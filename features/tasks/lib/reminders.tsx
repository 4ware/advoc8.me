import { createHash } from "node:crypto"
import { and, eq, inArray, lte, or } from "drizzle-orm"
import { getToday } from "@/features/clients/lib/retention"
import TaskDigestEmail from "@/features/tasks/emails/task-digest"
import { logTask } from "@/features/tasks/lib/task-service"
import type { TaskKind } from "@/features/tasks/types/task"
import { canManageTeam } from "@/features/team/lib/can-manage-team"
import type { Database } from "@/lib/db"
import { member, task, taskNotice, user } from "@/lib/db/schema"
import { sendEmail } from "@/lib/email/send-email"

type Stage = "reminder" | "due" | "overdue"
type Person = { userId: string; name: string; email: string; isManager: boolean }
type Notice = {
  id: string
  taskId: string
  kind: TaskKind
  stage: Stage
  isEscalation: boolean
}

const stageLabels: Record<Stage, string> = {
  overdue: "Überfällig",
  due: "Heute fällig",
  reminder: "Demnächst fällig",
}

/**
 * Where an item stands. Overdue deadlines count anew every day, so they are
 * sent daily until someone takes care of them.
 */
export function getStage(
  item: { kind: TaskKind; dueOn: string; reminderOn: string | null },
  today: string
): { stage: Stage; onDay: string } | null {
  if (item.dueOn < today) {
    if (item.kind === "appointment") return null
    return { stage: "overdue", onDay: item.kind === "deadline" ? today : item.dueOn }
  }
  if (item.dueOn === today) return { stage: "due", onDay: today }
  return item.reminderOn && item.reminderOn <= today
    ? { stage: "reminder", onDay: item.reminderOn }
    : null
}

/** Managers step in when it gets serious or when nobody is responsible. */
export function getRecipients(
  { kind, assigneeUserId }: { kind: TaskKind; assigneeUserId: string | null },
  stage: Stage,
  team: Person[]
) {
  const assignee = team.find(({ userId }) => userId === assigneeUserId)
  const isEscalation =
    !assignee || stage === "overdue" || (stage === "due" && kind === "deadline")
  return {
    isEscalation,
    people: team.filter(
      (person) => person === assignee || (isEscalation && person.isManager)
    ),
  }
}

export function describeNotices(notices: Array<{ kind: TaskKind; stage: Stage }>) {
  return (Object.keys(stageLabels) as Stage[]).flatMap((stage) => {
    const inStage = notices.filter((notice) => notice.stage === stage)
    const deadlines = inStage.filter(({ kind }) => kind === "deadline").length
    const others = inStage.length - deadlines
    const parts = [
      deadlines ? `${deadlines} ${deadlines === 1 ? "Frist" : "Fristen"}` : "",
      others ? `${others} ${others === 1 ? "weiterer Eintrag" : "weitere Einträge"}` : "",
    ].filter(Boolean)
    return parts.length ? [`${stageLabels[stage]}: ${parts.join(", ")}`] : []
  })
}

/**
 * Emails everyone what is coming up, due or overdue: one email per person, and
 * each item only once per stage. Safe to run as often as you like.
 */
export async function sendReminders(
  { db, baseURL }: { db: Database; baseURL: string },
  today = getToday()
) {
  const items = await db
    .select()
    .from(task)
    .where(
      and(eq(task.status, "open"), or(lte(task.dueOn, today), lte(task.reminderOn, today)))
    )
  if (!items.length) return { sent: 0, failed: 0 }

  const organizationIds = [...new Set(items.map(({ organizationId }) => organizationId))]
  const members = await db
    .select({
      organizationId: member.organizationId,
      role: member.role,
      userId: user.id,
      name: user.name,
      email: user.email,
      isAdmin: user.isAdmin,
    })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(inArray(member.organizationId, organizationIds))

  const inboxes = new Map<string, { person: Person; notices: Notice[] }>()
  for (const item of items) {
    const current = getStage(item, today)
    if (!current) continue
    const team = members
      .filter(({ organizationId }) => organizationId === item.organizationId)
      .map((row) => ({ ...row, isManager: canManageTeam(row) }))
    const { people, isEscalation } = getRecipients(item, current.stage, team)
    for (const person of people) {
      // Claimed before sending, so parallel runs don't send it twice.
      const [claimed] = await db
        .insert(taskNotice)
        .values({ taskId: item.id, userId: person.userId, ...current })
        .onConflictDoNothing()
        .returning({ id: taskNotice.id })
      if (!claimed) continue
      const inbox = inboxes.get(person.userId) ?? { person, notices: [] }
      inbox.notices.push({
        id: claimed.id,
        taskId: item.id,
        kind: item.kind,
        stage: current.stage,
        isEscalation,
      })
      inboxes.set(person.userId, inbox)
    }
  }

  let sent = 0
  let failed = 0
  for (const { person, notices } of inboxes.values()) {
    const lines = describeNotices(notices)
    const content = notices.map(({ taskId, stage }) => `${taskId}:${stage}`).sort().join()
    const hash = createHash("sha256").update(content).digest("hex").slice(0, 16)
    try {
      await sendEmail({
        to: person.email,
        subject: lines[0],
        template: <TaskDigestEmail lines={lines} url={new URL("/tasks", baseURL).toString()} />,
        idempotencyKey: `task-digest/${person.userId}/${today}/${hash}`,
        category: "task-digest",
      })
    } catch (error) {
      console.error("Task reminder failed", error)
      failed++
      // Released, so the next run tries again.
      await db.delete(taskNotice).where(
        inArray(
          taskNotice.id,
          notices.map(({ id }) => id)
        )
      )
      continue
    }
    sent++
    for (const { taskId, stage, isEscalation } of notices) {
      await logTask(
        db,
        taskId,
        "System",
        isEscalation ? "escalated" : "reminded",
        `${stageLabels[stage]}, an ${person.name}`
      )
    }
  }
  return { sent, failed }
}
