import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core"
import { suggestionKinds, suggestionStatuses } from "@/features/ai/types/ai"
import { organization } from "@/features/auth/lib/auth-schema"
import { document } from "@/features/documents/lib/document-schema"
import { documentCategories } from "@/features/documents/types/document"
import { periodUnits } from "@/features/tasks/lib/deadline-calculator"
import { task } from "@/features/tasks/lib/task-schema"
import { deadlineTypes } from "@/features/tasks/types/task"

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())
const createdAt = () => timestamp("created_at").defaultNow().notNull()
const optionalText = (name: string) => text(name).default("").notNull()
const organizationId = () =>
  text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" })

/** Without a row, the Kanzlei has never switched AI on. */
export const aiSettings = pgTable("ai_settings", {
  organizationId: organizationId().primaryKey(),
  enabled: boolean("enabled").default(false).notNull(),
  autoAnalyze: boolean("auto_analyze").default(false).notNull(),
  autoCategory: boolean("auto_category").default(false).notNull(),
  /** Who has confirmed that data may be handed to the provider. */
  confirmedBy: optionalText("confirmed_by"),
  confirmedAt: timestamp("confirmed_at"),
})

export const aiUsage = pgTable(
  "ai_usage",
  {
    organizationId: organizationId(),
    day: date("day").notNull(),
    requests: integer("requests").notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.day] })]
)

/** What the AI made of one version of a document. */
export const documentAnalysis = pgTable(
  "document_analysis",
  {
    id: id(),
    documentId: text("document_id")
      .notNull()
      .references(() => document.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    title: text("title").notNull(),
    category: text("category", { enum: documentCategories }).notNull(),
    summary: text("summary").notNull(),
    keyPoints: jsonb("key_points").$type<string[]>().notNull(),
    isPartial: boolean("is_partial").notNull(),
    model: text("model").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (table) => [unique("document_analysis_version_unique").on(table.documentId, table.version)]
)

/** Dates to check. Only a person turns them into deadlines. */
export const deadlineSuggestion = pgTable(
  "deadline_suggestion",
  {
    id: id(),
    documentId: text("document_id")
      .notNull()
      .references(() => document.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    position: integer("position").notNull(),
    kind: text("kind", { enum: suggestionKinds }).notNull(),
    title: text("title").notNull(),
    deadlineType: text("deadline_type", { enum: deadlineTypes }).notNull(),
    legalBasis: optionalText("legal_basis"),
    /** A date the document names itself. */
    statedOn: date("stated_on"),
    dueTime: optionalText("due_time"),
    /** Otherwise the period, and its start if the document names it. */
    eventOn: date("event_on"),
    amount: integer("amount"),
    unit: text("unit", { enum: periodUnits }),
    quote: text("quote").notNull(),
    isQuoteFound: boolean("is_quote_found").notNull(),
    status: text("status", { enum: suggestionStatuses }).default("open").notNull(),
    taskId: text("task_id").references(() => task.id, { onDelete: "set null" }),
    decidedBy: optionalText("decided_by"),
    decidedAt: timestamp("decided_at"),
    createdAt: createdAt(),
  },
  (table) => [index("deadline_suggestion_document_idx").on(table.documentId, table.status)]
)
