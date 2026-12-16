import { and, asc, count, eq, max } from "drizzle-orm"
import type { Staff } from "@/features/clients/lib/client-access"
import { WorkflowError } from "@/features/workflows/lib/workflow-error"
import {
  hasArea,
  hasCategory,
  type Workflow,
  type WorkflowInput,
} from "@/features/workflows/types/workflow"
import type { Database } from "@/lib/db"
import { member, workflow, workflowRun } from "@/lib/db/schema"

export async function listWorkflows(db: Database, staff: Staff) {
  const rows = await db
    .select({ row: workflow, runs: count(workflowRun.id), lastRunAt: max(workflowRun.createdAt) })
    .from(workflow)
    .leftJoin(workflowRun, eq(workflowRun.workflowId, workflow.id))
    .where(eq(workflow.organizationId, staff.organizationId))
    .groupBy(workflow.id)
    .orderBy(asc(workflow.createdAt))
  return {
    workflows: rows.map(
      ({ row, runs, lastRunAt }): Workflow => ({
        id: row.id,
        name: row.name,
        trigger: row.trigger,
        area: row.area,
        category: row.category,
        enabled: row.enabled,
        steps: row.steps,
        updatedBy: row.updatedBy,
        runs,
        lastRunAt: lastRunAt?.getTime() ?? null,
      })
    ),
    canManage: staff.canManage,
  }
}

async function toValues(db: Database, staff: Staff, input: WorkflowInput) {
  if (!staff.canManage) throw new WorkflowError("FORBIDDEN")
  const team = await db
    .select({ userId: member.userId })
    .from(member)
    .where(eq(member.organizationId, staff.organizationId))
  const isUnknown = ({ assigneeUserId }: WorkflowInput["steps"][number]) =>
    assigneeUserId && !team.some(({ userId }) => userId === assigneeUserId)
  if (input.steps.some(isUnknown)) throw new WorkflowError("INVALID_REFERENCE")
  return {
    ...input,
    // A condition the trigger doesn't know would only be confusing later.
    area: hasArea(input.trigger) ? input.area : ("" as const),
    category: hasCategory(input.trigger) ? input.category : ("" as const),
    updatedBy: staff.name,
  }
}

const isOwn = (staff: Staff, workflowId: string) =>
  and(eq(workflow.id, workflowId), eq(workflow.organizationId, staff.organizationId))

export async function createWorkflow(db: Database, staff: Staff, input: WorkflowInput) {
  const values = await toValues(db, staff, input)
  const [created] = await db
    .insert(workflow)
    .values({ ...values, organizationId: staff.organizationId })
    .returning({ id: workflow.id })
  return created
}

export async function updateWorkflow(
  db: Database,
  staff: Staff,
  workflowId: string,
  input: WorkflowInput
) {
  const values = await toValues(db, staff, input)
  const updated = await db
    .update(workflow)
    .set(values)
    .where(isOwn(staff, workflowId))
    .returning({ id: workflow.id })
  if (!updated.length) throw new WorkflowError("NOT_FOUND")
}

/** Tasks it has created stay. */
export async function deleteWorkflow(db: Database, staff: Staff, workflowId: string) {
  if (!staff.canManage) throw new WorkflowError("FORBIDDEN")
  const deleted = await db
    .delete(workflow)
    .where(isOwn(staff, workflowId))
    .returning({ id: workflow.id })
  if (!deleted.length) throw new WorkflowError("NOT_FOUND")
}
