import { boolean, date, index, integer, pgTable, primaryKey, text, timestamp, unique } from "drizzle-orm/pg-core"
import { organization, user } from "@/features/auth/lib/auth-schema"
import { caseLogActions, caseStatuses, legalAreas, partyRoles } from "@/features/cases/types/case"
import { client } from "@/features/clients/lib/client-schema"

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

/** A matter of a client. `case` is a reserved word in SQL. */
export const legalCase = pgTable(
  "legal_case",
  {
    id: id(),
    organizationId: organizationId(),
    clientId: text("client_id")
      .notNull()
      .references(() => client.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    number: integer("number").notNull(),
    /** The file number people use, made of the two above. */
    reference: text("reference").notNull(),
    title: text("title").notNull(),
    area: text("area", { enum: legalAreas }).notNull(),
    description: optionalText("description"),
    responsibleUserId: text("responsible_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    status: text("status", { enum: caseStatuses }).default("open").notNull(),
    openedOn: date("opened_on").notNull(),
    closedOn: date("closed_on"),
    /** Clients see title, area, status and the note below, and nothing else. */
    visibleToClient: boolean("visible_to_client").default(false).notNull(),
    clientNote: optionalText("client_note"),
    clientNoteAt: timestamp("client_note_at"),
    createdAt: createdAt(),
    /** Also moves when something happens in the case, see `logCase()`. */
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    unique("legal_case_number_unique").on(table.organizationId, table.year, table.number),
    index("legal_case_client_idx").on(table.clientId),
    index("legal_case_organization_idx").on(table.organizationId, table.updatedAt),
  ]
)

/** Last number given out per year, so that none is used twice. */
export const caseCounter = pgTable(
  "case_counter",
  {
    organizationId: organizationId(),
    year: integer("year").notNull(),
    last: integer("last").notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.year] })]
)

const caseId = () =>
  text("case_id")
    .notNull()
    .references(() => legalCase.id, { onDelete: "cascade" })

/** Everyone involved besides the client. Opponents count in conflict checks. */
export const caseParty = pgTable(
  "case_party",
  {
    id: id(),
    caseId: caseId(),
    role: text("role", { enum: partyRoles }).notNull(),
    name: text("name").notNull(),
    reference: optionalText("reference"),
    email: optionalText("email"),
    phone: optionalText("phone"),
    address: optionalText("address"),
    notes: optionalText("notes"),
    createdAt: createdAt(),
  },
  (table) => [index("case_party_case_idx").on(table.caseId)]
)

export const caseNote = pgTable(
  "case_note",
  {
    id: id(),
    caseId: caseId(),
    content: text("content").notNull(),
    authorUserId: text("author_user_id").references(() => user.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    createdAt: createdAt(),
  },
  (table) => [index("case_note_case_idx").on(table.caseId, table.createdAt)]
)

/** What happened in a case. Entries are only ever added. */
export const caseLog = pgTable(
  "case_log",
  {
    id: id(),
    caseId: caseId(),
    action: text("action", { enum: caseLogActions }).notNull(),
    userName: text("user_name").notNull(),
    detail: optionalText("detail"),
    createdAt: createdAt(),
  },
  (table) => [index("case_log_case_idx").on(table.caseId, table.createdAt)]
)
