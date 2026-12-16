import { and, asc, count, desc, eq, gte, isNull, lte, ne, type SQL } from "drizzle-orm"
import { lockCase, logCase } from "@/features/cases/lib/case-access"
import type { Staff, Transaction } from "@/features/clients/lib/client-access"
import type { CaseLogAction } from "@/features/cases/types/case"
import { getToday } from "@/features/clients/lib/retention"
import { TaskError } from "@/features/tasks/lib/task-error"
import {
  TASK_LIST_LIMIT,
  taskKindLabels,
  type CloseTaskValues,
  type Task,
  type TaskDetail,
  type TaskInput,
  type TaskKind,
  type TaskLogAction,
  type TaskQuery,
  type TaskSummary,
  type TeamLoad,
  type UpdateTaskValues,
} from "@/features/tasks/types/task"
import { addDays } from "@/lib/day"
import { takeSnapshot } from "@/features/versions/lib/snapshot"
import { saveVersion } from "@/features/versions/lib/version-service"
import type { Database } from "@/lib/db"
import { client, legalCase, member, task, taskLog, user } from "@/lib/db/schema"
import { formatDate } from "@/lib/format-date"

/** Items with client and responsible person, as long as they are in the team. */
function selectTasks(db: Database, organizationId: string, ...conditions: Array<SQL | undefined>) {
  return db
    .select({ task, clientName: client.name, caseReference: legalCase.reference, assignee: user.name })
    .from(task)
    .leftJoin(client, eq(client.id, task.clientId))
    .leftJoin(legalCase, eq(legalCase.id, task.caseId))
    .leftJoin(
      member,
      and(eq(member.userId, task.assigneeUserId), eq(member.organizationId, task.organizationId))
    )
    .leftJoin(user, eq(user.id, member.userId))
    .where(and(eq(task.organizationId, organizationId), ...conditions))
}

type Row = Awaited<ReturnType<typeof selectTasks>>[number]

const toTask = ({ task: row, clientName, caseReference, assignee }: Row): Task => ({
  id: row.id,
  kind: row.kind,
  title: row.title,
  notes: row.notes,
  clientId: row.clientId ?? "",
  clientName,
  caseId: row.caseId ?? "",
  caseReference,
  assigneeUserId: row.assigneeUserId ?? "",
  assignee,
  dueOn: row.dueOn,
  dueTime: row.dueTime,
  deadlineType: row.deadlineType,
  legalBasis: row.legalBasis,
  reminderOn: row.reminderOn ?? "",
  calculation: row.calculation,
  status: row.status,
  createdBy: row.createdBy,
  verifiedBy: row.verifiedBy,
  verifiedAt: row.verifiedAt?.getTime() ?? null,
  closedBy: row.closedBy,
  closedAt: row.closedAt?.getTime() ?? null,
  closingNote: row.closingNote,
})

export async function listTasks(
  db: Database,
  staff: Staff,
  query: TaskQuery,
  limit = TASK_LIST_LIMIT
) {
  const where = [
    query.kind && eq(task.kind, query.kind),
    query.status && (query.status === "open" ? eq(task.status, "open") : ne(task.status, "open")),
    query.assignee &&
      (query.assignee === "none" ? isNull(member.id) : eq(task.assigneeUserId, query.assignee)),
    query.clientId && eq(task.clientId, query.clientId),
    query.caseId && eq(task.caseId, query.caseId),
    query.from && gte(task.dueOn, query.from),
    query.to && lte(task.dueOn, query.to),
  ].map((condition) => condition || undefined)
  // Closed items are looked up from the latest, open ones from the most urgent.
  const order = query.status === "closed" ? desc : asc
  const [rows, [{ total }]] = await Promise.all([
    selectTasks(db, staff.organizationId, ...where)
      .orderBy(order(task.dueOn), asc(task.dueTime), asc(task.createdAt))
      .limit(limit),
    db
      .select({ total: count() })
      .from(task)
      .leftJoin(
        member,
        and(
          eq(member.userId, task.assigneeUserId),
          eq(member.organizationId, task.organizationId)
        )
      )
      .where(and(eq(task.organizationId, staff.organizationId), ...where)),
  ])
  return { tasks: rows.map(toTask), total }
}

export async function getSummary(db: Database, staff: Staff): Promise<TaskSummary> {
  const today = getToday()
  const [mine, [{ upcomingDeadlines }]] = await Promise.all([
    selectTasks(
      db,
      staff.organizationId,
      eq(task.status, "open"),
      eq(task.assigneeUserId, staff.userId)
    ).orderBy(asc(task.dueOn), asc(task.dueTime)),
    db
      .select({ upcomingDeadlines: count() })
      .from(task)
      .where(
        and(
          eq(task.organizationId, staff.organizationId),
          eq(task.status, "open"),
          eq(task.kind, "deadline"),
          lte(task.dueOn, addDays(today, 7))
        )
      ),
  ])
  const tasks = mine.map(toTask)
  const work = tasks.filter(({ kind }) => kind !== "appointment")
  return {
    openTasks: work.length,
    overdueTasks: work.filter(({ dueOn }) => dueOn < today).length,
    upcomingDeadlines,
    // Past appointments are over, everything else stays until it's done.
    today: tasks.filter(
      ({ dueOn, kind }) => dueOn === today || (dueOn < today && kind !== "appointment")
    ),
  }
}

/** Who has how much to do. */
export async function getTeamLoad(db: Database, staff: Staff): Promise<TeamLoad> {
  const today = getToday()
  const nextWeek = addDays(today, 7)
  const [colleagues, rows] = await Promise.all([
    db
      .select({ userId: user.id, name: user.name })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(eq(member.organizationId, staff.organizationId))
      .orderBy(asc(user.name)),
    db
      .select({ userId: member.userId, kind: task.kind, dueOn: task.dueOn })
      .from(task)
      .leftJoin(
        member,
        and(
          eq(member.userId, task.assigneeUserId),
          eq(member.organizationId, task.organizationId)
        )
      )
      .where(
        and(
          eq(task.organizationId, staff.organizationId),
          eq(task.status, "open"),
          ne(task.kind, "appointment")
        )
      ),
  ])
  return [...colleagues, { userId: null, name: "Nicht zugewiesen" }].map((person) => {
    const own = rows.filter(({ userId }) => userId === person.userId)
    return {
      ...person,
      overdue: own.filter(({ dueOn }) => dueOn < today).length,
      today: own.filter(({ dueOn }) => dueOn === today).length,
      nextWeek: own.filter(({ dueOn }) => dueOn > today && dueOn <= nextWeek).length,
      deadlines: own.filter(({ kind }) => kind === "deadline").length,
      open: own.length,
    }
  })
}

async function isOnlyMember(db: Database | Transaction, organizationId: string) {
  const [{ members }] = await db
    .select({ members: count() })
    .from(member)
    .where(eq(member.organizationId, organizationId))
  return members === 1
}

/** Four eyes: not whoever set the date, unless there is nobody else. */
const mayVerify = async (
  db: Database | Transaction,
  staff: Staff,
  enteredByUserId: string | null
) => enteredByUserId !== staff.userId || (await isOnlyMember(db, staff.organizationId))

export async function getTask(db: Database, staff: Staff, taskId: string): Promise<TaskDetail> {
  const [row] = await selectTasks(db, staff.organizationId, eq(task.id, taskId))
  if (!row) throw new TaskError("NOT_FOUND")
  const log = await db
    .select()
    .from(taskLog)
    .where(eq(taskLog.taskId, taskId))
    .orderBy(desc(taskLog.createdAt))
  return {
    task: toTask(row),
    log: log.map(({ id, action, userName, detail, createdAt }) => ({
      id,
      action,
      userName,
      detail,
      createdAt: createdAt.getTime(),
    })),
    canVerify:
      row.task.kind === "deadline" &&
      row.task.status === "open" &&
      !row.task.verifiedAt &&
      (await mayVerify(db, staff, row.task.enteredByUserId)),
  }
}

/** The latest entries about all deadlines of the Kanzlei. */
export async function getDeadlineLog(db: Database, staff: Staff) {
  const rows = await db
    .select({ entry: taskLog, title: task.title })
    .from(taskLog)
    .innerJoin(task, eq(task.id, taskLog.taskId))
    .where(and(eq(task.organizationId, staff.organizationId), eq(task.kind, "deadline")))
    .orderBy(desc(taskLog.createdAt))
    .limit(100)
  return rows.map(({ entry, title }) => ({
    id: entry.id,
    taskId: entry.taskId,
    title,
    action: entry.action,
    userName: entry.userName,
    detail: entry.detail,
    createdAt: entry.createdAt.getTime(),
  }))
}

export async function logTask(
  db: Database | Transaction,
  taskId: string,
  userName: string,
  action: TaskLogAction,
  detail = ""
) {
  // The app's clock, so entries made in one transaction keep their order.
  await db.insert(taskLog).values({ taskId, userName, action, detail, createdAt: new Date() })
}

async function lockTask(tx: Transaction, staff: Staff, taskId: string) {
  const [row] = await tx
    .select()
    .from(task)
    .where(and(eq(task.id, taskId), eq(task.organizationId, staff.organizationId)))
    .for("update")
  if (!row) throw new TaskError("NOT_FOUND")
  return row
}

async function findAssignee(tx: Transaction, staff: Staff, userId: string) {
  const [row] = await tx
    .select({ name: user.name })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(and(eq(member.userId, userId), eq(member.organizationId, staff.organizationId)))
  return row
}

async function findClient(tx: Transaction, staff: Staff, clientId: string) {
  const [row] = await tx
    .select({ name: client.name })
    .from(client)
    .where(and(eq(client.id, clientId), eq(client.organizationId, staff.organizationId)))
  return row
}

/** Nothing new may be added to a closed case, where nobody would look for it. */
async function checkCase(
  tx: Transaction,
  staff: Staff,
  { caseId, clientId }: { caseId: string | null; clientId: string | null }
) {
  if (!caseId || !clientId) {
    if (caseId) throw new TaskError("INVALID_REFERENCE")
    return
  }
  // Clients are always locked before their cases, so nobody waits in a circle.
  await tx.select({ id: client.id }).from(client).where(eq(client.id, clientId)).for("key share")
  const row = await lockCase(tx, staff, caseId)
  if (!row || row.clientId !== clientId) throw new TaskError("INVALID_REFERENCE")
  if (row.status === "closed") throw new TaskError("CASE_CLOSED")
}

/** Deadlines and the like also appear in the history of their case. */
async function logInCase(
  tx: Transaction,
  staff: Staff,
  { caseId, kind, title }: { caseId: string | null; kind: TaskKind; title: string },
  action: CaseLogAction,
  detail = ""
) {
  if (!caseId) return
  const name = `${taskKindLabels[kind]}: ${title}`
  await logCase(tx, caseId, staff.name, action, detail ? `${name}. ${detail}` : name)
}

function toColumns(input: TaskInput) {
  const isDeadline = input.kind === "deadline"
  return {
    kind: input.kind,
    title: input.title,
    notes: input.notes,
    clientId: input.clientId || null,
    caseId: input.caseId || null,
    assigneeUserId: input.assigneeUserId || null,
    dueOn: input.dueOn,
    dueTime: input.dueTime,
    reminderOn: input.reminderOn || null,
    // Hidden in the form for everything else.
    deadlineType: isDeadline ? input.deadlineType : ("statutory" as const),
    legalBasis: isDeadline ? input.legalBasis : "",
    calculation: isDeadline ? input.calculation : null,
  }
}

/** For changes that add a task along the way, in their own transaction. */
export async function insertTask(tx: Transaction, staff: Staff, input: TaskInput) {
  if (input.assigneeUserId && !(await findAssignee(tx, staff, input.assigneeUserId))) {
    throw new TaskError("INVALID_REFERENCE")
  }
  if (input.clientId && !(await findClient(tx, staff, input.clientId))) {
    throw new TaskError("INVALID_REFERENCE")
  }
  const columns = toColumns(input)
  await checkCase(tx, staff, columns)
  const [created] = await tx
    .insert(task)
    .values({
      ...columns,
      organizationId: staff.organizationId,
      createdBy: staff.name,
      enteredByUserId: staff.userId,
    })
    .returning({ id: task.id })
  const due = `Fällig am ${formatDate(input.dueOn)}`
  await logTask(tx, created.id, staff.name, "created", due)
  await logInCase(tx, staff, columns, "task-added", due)
  await saveVersion(tx, staff, "task", created.id, null)
  return created
}

export function createTask(
  db: Database,
  staff: Staff,
  input: TaskInput,
  /** Runs in the same transaction; if it throws, nothing is saved. */
  afterSave?: (tx: Transaction, taskId: string) => Promise<void>
) {
  return db.transaction(async (tx) => {
    const created = await insertTask(tx, staff, input)
    await afterSave?.(tx, created.id)
    return created
  })
}

const fieldLabels = {
  title: "Bezeichnung",
  notes: "Notizen",
  clientId: "Mandant",
  caseId: "Akte",
  dueTime: "Uhrzeit",
  reminderOn: "Erinnerung",
  deadlineType: "Fristart",
  legalBasis: "Grundlage",
} as const

export function updateTask(
  db: Database,
  staff: Staff,
  taskId: string,
  { changeNote, ...input }: UpdateTaskValues
) {
  return db.transaction(async (tx) => {
    const current = await lockTask(tx, staff, taskId)
    const before = await takeSnapshot(tx, "task", current.id)
    if (current.status !== "open") throw new TaskError("INVALID_STATUS")
    // A deadline can't turn into something with fewer rules.
    if (input.kind !== current.kind) throw new TaskError("INVALID_STATUS")
    const next = toColumns(input)
    const isMoved = next.dueOn !== current.dueOn
    const isDeadline = current.kind === "deadline"
    if (isDeadline && isMoved && !changeNote) throw new TaskError("NOTE_REQUIRED")
    if (
      next.clientId &&
      next.clientId !== current.clientId &&
      !(await findClient(tx, staff, next.clientId))
    ) {
      throw new TaskError("INVALID_REFERENCE")
    }

    const isOtherCase = next.caseId !== current.caseId
    if (isOtherCase) await checkCase(tx, staff, next)
    else if (next.caseId && next.clientId !== current.clientId) {
      throw new TaskError("INVALID_REFERENCE")
    }

    const changes: string[] = []
    if (next.assigneeUserId !== current.assigneeUserId) {
      const person = next.assigneeUserId
        ? await findAssignee(tx, staff, next.assigneeUserId)
        : { name: "niemand" }
      if (!person) throw new TaskError("INVALID_REFERENCE")
      changes.push(`Zuständig ist jetzt ${person.name}`)
    }
    const fields = (Object.keys(fieldLabels) as Array<keyof typeof fieldLabels>).filter(
      (field) => next[field] !== current[field]
    )
    if (fields.length) {
      changes.push(`Geändert: ${fields.map((field) => fieldLabels[field]).join(", ")}`)
    }

    await tx
      .update(task)
      .set({
        ...next,
        // A new date is as unchecked as a new deadline.
        ...(isMoved
          ? { enteredByUserId: staff.userId, verifiedBy: "", verifiedAt: null }
          : {}),
      })
      .where(eq(task.id, current.id))
    if (isMoved) {
      const dates = `${formatDate(current.dueOn)} → ${formatDate(next.dueOn)}`
      const detail = changeNote ? `${dates}. ${changeNote}` : dates
      await logTask(tx, current.id, staff.name, "rescheduled", detail)
      if (!isOtherCase) await logInCase(tx, staff, next, "task-moved", detail)
    }
    if (isOtherCase) {
      await logInCase(tx, staff, current, "task-removed")
      await logInCase(tx, staff, next, "task-added", `Fällig am ${formatDate(next.dueOn)}`)
    }
    if (changes.length) {
      await logTask(tx, current.id, staff.name, "updated", changes.join(". "))
    }
    await saveVersion(tx, staff, "task", current.id, before)
  })
}

export function verifyTask(db: Database, staff: Staff, taskId: string, dueOn: string) {
  return db.transaction(async (tx) => {
    const current = await lockTask(tx, staff, taskId)
    const before = await takeSnapshot(tx, "task", current.id)
    if (current.kind !== "deadline" || current.status !== "open" || current.verifiedAt) {
      throw new TaskError("INVALID_STATUS")
    }
    if (current.dueOn !== dueOn) throw new TaskError("DATE_CHANGED")
    if (!(await mayVerify(tx, staff, current.enteredByUserId))) {
      throw new TaskError("SELF_VERIFICATION")
    }
    await tx
      .update(task)
      .set({ verifiedBy: staff.name, verifiedAt: new Date() })
      .where(eq(task.id, current.id))
    await logTask(tx, current.id, staff.name, "verified", `Fristende ${formatDate(dueOn)}`)
    await saveVersion(tx, staff, "task", current.id, before)
  })
}

/** Completes or cancels an item. Deadlines need a note on how or why. */
export function closeTask(
  db: Database,
  staff: Staff,
  taskId: string,
  { status, note }: CloseTaskValues
) {
  return db.transaction(async (tx) => {
    const current = await lockTask(tx, staff, taskId)
    const before = await takeSnapshot(tx, "task", current.id)
    if (current.status !== "open") throw new TaskError("INVALID_STATUS")
    if (current.kind === "deadline" && !note) throw new TaskError("NOTE_REQUIRED")
    await tx
      .update(task)
      .set({ status, closingNote: note, closedBy: staff.name, closedAt: new Date() })
      .where(eq(task.id, current.id))
    await logTask(tx, current.id, staff.name, status, note)
    await logInCase(tx, staff, current, status === "done" ? "task-done" : "task-cancelled", note)
    await saveVersion(tx, staff, "task", current.id, before)
  })
}

export function reopenTask(db: Database, staff: Staff, taskId: string) {
  return db.transaction(async (tx) => {
    const current = await lockTask(tx, staff, taskId)
    const before = await takeSnapshot(tx, "task", current.id)
    if (current.status === "open") throw new TaskError("INVALID_STATUS")
    await checkCase(tx, staff, current)
    await tx
      .update(task)
      .set({ status: "open", closingNote: "", closedBy: "", closedAt: null })
      .where(eq(task.id, current.id))
    await logTask(tx, current.id, staff.name, "reopened")
    await logInCase(tx, staff, current, "task-reopened")
    await saveVersion(tx, staff, "task", current.id, before)
  })
}
