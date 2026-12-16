import { and, asc, eq } from "drizzle-orm"
import type { LegalArea } from "@/features/cases/types/case"
import type { Staff, Transaction } from "@/features/clients/lib/client-access"
import { getToday } from "@/features/clients/lib/retention"
import type { DocumentCategory } from "@/features/documents/types/document"
import { isWorkday } from "@/features/tasks/lib/holidays"
import { insertTask } from "@/features/tasks/lib/task-service"
import { emptyTask } from "@/features/tasks/types/task"
import {
  hasArea,
  hasCategory,
  type WorkflowTrigger,
} from "@/features/workflows/types/workflow"
import { addDays } from "@/lib/day"
import { client, legalCase, member, workflow, workflowRun } from "@/lib/db/schema"

export type WorkflowEvent = {
  trigger: WorkflowTrigger
  /** What it is about; a workflow runs once for each. */
  subjectId: string
  clientId: string | null
  caseId: string | null
  area?: LegalArea
  category?: DocumentCategory
}

/**
 * Creates the tasks of all workflows that wait for this event. Runs in the
 * transaction of the change itself: either both are saved or neither, so no
 * task gets lost unnoticed.
 */
export async function runWorkflows(tx: Transaction, staff: Staff, event: WorkflowEvent) {
  const { trigger, subjectId, clientId, caseId } = event
  const candidates = await tx
    .select()
    .from(workflow)
    .where(
      and(
        eq(workflow.organizationId, staff.organizationId),
        eq(workflow.trigger, trigger),
        eq(workflow.enabled, true)
      )
    )
    .orderBy(asc(workflow.createdAt))
  const matching = candidates.filter(
    ({ area, category }) =>
      (!hasArea(trigger) || !area || area === event.area) &&
      (!hasCategory(trigger) || !category || category === event.category)
  )
  if (!matching.length) return

  const [owner] = await tx.select().from(client).where(eq(client.id, clientId ?? ""))
  const [foundCase] = await tx.select().from(legalCase).where(eq(legalCase.id, caseId ?? ""))
  const team = await tx
    .select({ userId: member.userId })
    .from(member)
    .where(eq(member.organizationId, staff.organizationId))
  const isMember = (userId: string | null | undefined) =>
    Boolean(userId) && team.some((person) => person.userId === userId)
  // Otherwise whoever has set it off, so the task is on someone's list. Clients
  // in the portal are no members: their tasks stay open for everyone.
  const responsible =
    [foundCase?.responsibleUserId, owner?.responsibleUserId, staff.userId].find(isMember) ?? ""
  // Nothing can be added to a closed case, so its number goes into the notes.
  const isClosed = foundCase?.status === "closed"

  for (const { id, name, steps } of matching) {
    const started = await tx
      .insert(workflowRun)
      .values({ workflowId: id, subjectId, clientId })
      .onConflictDoNothing()
      .returning({ id: workflowRun.id })
    if (!started.length) continue
    const author = { ...staff, name: `Workflow „${name}“` }
    for (const step of steps) {
      let dueOn = addDays(getToday(), step.days)
      while (!isWorkday(dueOn, "")) dueOn = addDays(dueOn, 1)
      await insertTask(tx, author, {
        ...emptyTask,
        kind: step.kind,
        title: step.title,
        dueOn,
        clientId: clientId ?? "",
        caseId: isClosed ? "" : (caseId ?? ""),
        notes: isClosed ? `Akte ${foundCase.reference}` : "",
        // Nobody who has left the team.
        assigneeUserId: isMember(step.assigneeUserId) ? step.assigneeUserId : responsible,
      })
    }
  }
}
