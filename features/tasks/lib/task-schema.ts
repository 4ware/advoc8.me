import { date, index, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core"
import { organization, user } from "@/features/auth/lib/auth-schema"
import { legalCase } from "@/features/cases/lib/case-schema"
import { client } from "@/features/clients/lib/client-schema"
import type { Calculation } from "@/features/tasks/lib/deadline-calculator"
import {
  deadlineTypes,
  taskKinds,
  taskLogActions,
  taskStatuses,
} from "@/features/tasks/types/task"

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())
const createdAt = () => timestamp("created_at").defaultNow().notNull()
const optionalText = (name: string) => text(name).default("").notNull()

/** Deadlines, follow-ups, tasks and appointments: everything with a date. */
export const task = pgTable(
  "task",
  {
    id: id(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    clientId: text("client_id").references(() => client.id, { onDelete: "cascade" }),
    /** Always a case of the same client. */
    caseId: text("case_id").references(() => legalCase.id, { onDelete: "set null" }),
    kind: text("kind", { enum: taskKinds }).notNull(),
    title: text("title").notNull(),
    notes: optionalText("notes"),
    assigneeUserId: text("assignee_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    dueOn: date("due_on").notNull(),
    /** `HH:MM`, or empty for the whole day. */
    dueTime: optionalText("due_time"),
    reminderOn: date("reminder_on"),
    deadlineType: text("deadline_type", { enum: deadlineTypes }).default("statutory").notNull(),
    legalBasis: optionalText("legal_basis"),
    /** What the suggested end was calculated from; null if entered by hand. */
    calculation: jsonb("calculation").$type<Calculation>(),
    status: text("status", { enum: taskStatuses }).default("open").notNull(),
    createdBy: text("created_by").notNull(),
    /** Who set the current date. Someone else has to verify a deadline. */
    enteredByUserId: text("entered_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    verifiedBy: optionalText("verified_by"),
    verifiedAt: timestamp("verified_at"),
    closedBy: optionalText("closed_by"),
    closedAt: timestamp("closed_at"),
    closingNote: optionalText("closing_note"),
    createdAt: createdAt(),
  },
  (table) => [
    index("task_organization_due_idx").on(table.organizationId, table.status, table.dueOn),
    index("task_client_idx").on(table.clientId),
    index("task_case_idx").on(table.caseId),
  ]
)

const taskId = () =>
  text("task_id")
    .notNull()
    .references(() => task.id, { onDelete: "cascade" })

/** What happened to an item. Entries are only ever added. */
export const taskLog = pgTable(
  "task_log",
  {
    id: id(),
    taskId: taskId(),
    action: text("action", { enum: taskLogActions }).notNull(),
    userName: text("user_name").notNull(),
    detail: optionalText("detail"),
    createdAt: createdAt(),
  },
  (table) => [index("task_log_task_idx").on(table.taskId, table.createdAt)]
)

/** Reminders already sent, so that nobody gets the same one twice. */
export const taskNotice = pgTable(
  "task_notice",
  {
    id: id(),
    taskId: taskId(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    stage: text("stage", { enum: ["reminder", "due", "overdue"] }).notNull(),
    onDay: date("on_day").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    unique("task_notice_unique").on(table.taskId, table.userId, table.stage, table.onDay),
  ]
)
