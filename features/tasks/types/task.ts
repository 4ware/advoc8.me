import { z } from "zod"
import { calculationSchema } from "@/features/tasks/lib/deadline-calculator"

export const taskKinds = ["deadline", "follow-up", "task", "appointment"] as const
export type TaskKind = (typeof taskKinds)[number]
export const taskKindLabels: Record<TaskKind, string> = {
  deadline: "Frist",
  "follow-up": "Wiedervorlage",
  task: "Aufgabe",
  appointment: "Termin",
}

export const deadlineTypes = ["statutory", "court", "contractual"] as const
export const deadlineTypeLabels: Record<(typeof deadlineTypes)[number], string> = {
  statutory: "Gesetzliche Frist",
  court: "Gerichtliche Frist",
  contractual: "Vertragliche Frist",
}

export const taskStatuses = ["open", "done", "cancelled"] as const
export type TaskStatus = (typeof taskStatuses)[number]
export const taskStatusLabels: Record<TaskStatus, string> = {
  open: "Offen",
  done: "Erledigt",
  cancelled: "Gestrichen",
}

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Bitte höchstens ${max} Zeichen eingeben.` })
const dayError = { error: "Bitte geben Sie ein gültiges Datum ein." }

const taskFields = {
  kind: z.enum(taskKinds),
  title: text(200).min(1, { error: "Bitte geben Sie eine Bezeichnung ein." }),
  notes: text(5000),
  /** Empty when it concerns no client. */
  clientId: z.string(),
  /** A case of that client, or empty. */
  caseId: z.string(),
  /** Empty when nobody is responsible yet. */
  assigneeUserId: z.string(),
  dueOn: z.iso.date(dayError),
  dueTime: z.union([z.literal(""), z.iso.time({ precision: -1 })], {
    error: "Bitte geben Sie eine gültige Uhrzeit ein.",
  }),
  deadlineType: z.enum(deadlineTypes),
  legalBasis: text(200),
  /** For deadlines the mandatory early warning (Vorfrist). */
  reminderOn: z.union([z.literal(""), z.iso.date()], dayError),
  calculation: calculationSchema.nullable(),
}

type Refined = { kind: string; assigneeUserId: string; reminderOn: string; dueOn: string }

function checkTask(task: Refined, ctx: z.RefinementCtx) {
  const fail = (path: string, message: string) =>
    ctx.addIssue({ code: "custom", path: [path], message })
  if (task.kind === "deadline") {
    if (!task.assigneeUserId) fail("assigneeUserId", "Jede Frist braucht eine zuständige Person.")
    if (!task.reminderOn) fail("reminderOn", "Bitte geben Sie eine Vorfrist ein.")
  }
  if (task.reminderOn && task.dueOn && task.reminderOn > task.dueOn) {
    fail("reminderOn", "Die Erinnerung muss vor dem Fristende liegen.")
  }
}

export const taskInputSchema = z.object(taskFields).superRefine(checkTask)
export type TaskInput = z.infer<typeof taskInputSchema>

export const updateTaskSchema = z
  .object({
    ...taskFields,
    /** Required when a deadline moves. */
    changeNote: text(1000),
  })
  .superRefine(checkTask)
export type UpdateTaskValues = z.infer<typeof updateTaskSchema>

export const emptyTask: TaskInput = {
  kind: "task",
  title: "",
  notes: "",
  clientId: "",
  caseId: "",
  assigneeUserId: "",
  dueOn: "",
  dueTime: "",
  deadlineType: "statutory",
  legalBasis: "",
  reminderOn: "",
  calculation: null,
}

export const closeTaskSchema = z.object({
  status: z.enum(["done", "cancelled"]),
  note: text(1000),
})
export type CloseTaskValues = z.infer<typeof closeTaskSchema>

/** The date that was checked, so a change in the meantime isn't confirmed. */
export const verifyTaskSchema = z.object({ dueOn: z.iso.date() })

// Answers of the API. Points in time are milliseconds.

export const taskSchema = z.object({
  id: z.string(),
  ...taskFields,
  clientName: z.string().nullable(),
  /** File number of the case. */
  caseReference: z.string().nullable(),
  /** Null when unassigned or when the person has left the Kanzlei. */
  assignee: z.string().nullable(),
  status: z.enum(taskStatuses),
  createdBy: z.string(),
  verifiedBy: z.string(),
  verifiedAt: z.number().nullable(),
  closedBy: z.string(),
  closedAt: z.number().nullable(),
  closingNote: z.string(),
})
export type Task = z.infer<typeof taskSchema>

export const TASK_LIST_LIMIT = 500
export const taskListSchema = z.object({ tasks: z.array(taskSchema), total: z.number() })

export const taskQuerySchema = z.object({
  kind: z.enum(taskKinds).optional(),
  status: z.enum(["open", "closed"]).optional(),
  /** A user id, or `none` for what nobody is responsible for. */
  assignee: z.string().optional(),
  clientId: z.string().optional(),
  caseId: z.string().optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
})
export type TaskQuery = z.infer<typeof taskQuerySchema>

export const taskLogActions = [
  "created",
  "updated",
  "rescheduled",
  "verified",
  "done",
  "cancelled",
  "reopened",
  "reminded",
  "escalated",
] as const
export type TaskLogAction = (typeof taskLogActions)[number]
export const taskLogActionLabels: Record<TaskLogAction, string> = {
  created: "Eingetragen",
  updated: "Geändert",
  rescheduled: "Datum geändert",
  verified: "Geprüft",
  done: "Erledigt",
  cancelled: "Gestrichen",
  reopened: "Wieder geöffnet",
  reminded: "Erinnerung verschickt",
  escalated: "Eskaliert",
}

export const taskLogEntrySchema = z.object({
  id: z.string(),
  action: z.enum(taskLogActions),
  userName: z.string(),
  detail: z.string(),
  createdAt: z.number(),
})
export type TaskLogEntry = z.infer<typeof taskLogEntrySchema>

export const taskDetailSchema = z.object({
  task: taskSchema,
  log: z.array(taskLogEntrySchema),
  /** Whether the user asking may confirm the deadline. */
  canVerify: z.boolean(),
})
export type TaskDetail = z.infer<typeof taskDetailSchema>

export const deadlineLogSchema = z.array(
  taskLogEntrySchema.extend({ taskId: z.string(), title: z.string() })
)

export const teamLoadSchema = z.array(
  z.object({
    /** Null for everything nobody is responsible for. */
    userId: z.string().nullable(),
    name: z.string(),
    overdue: z.number(),
    today: z.number(),
    nextWeek: z.number(),
    deadlines: z.number(),
    open: z.number(),
  })
)
export type TeamLoad = z.infer<typeof teamLoadSchema>

export const taskSummarySchema = z.object({
  /** Open items of the user, without appointments. */
  openTasks: z.number(),
  overdueTasks: z.number(),
  /** Deadlines of the whole Kanzlei within seven days, overdue ones included. */
  upcomingDeadlines: z.number(),
  /** What the user has to look at today, overdue items first. */
  today: z.array(taskSchema),
})
export type TaskSummary = z.infer<typeof taskSummarySchema>

export const reminderResultSchema = z.object({ sent: z.number(), failed: z.number() })

export const taskErrorCodes = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "INVALID_REFERENCE",
  "INVALID_STATUS",
  "NOTE_REQUIRED",
  "SELF_VERIFICATION",
  "DATE_CHANGED",
  "CASE_CLOSED",
  "FAILED",
] as const
export type TaskErrorCode = (typeof taskErrorCodes)[number]
export const taskErrorSchema = z.object({ code: z.enum(taskErrorCodes) })
