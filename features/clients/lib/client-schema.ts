import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core"
import { organization, user } from "@/features/auth/lib/auth-schema"
import {
  auditActions,
  channels,
  clientStatuses,
  clientTypes,
  conflictStatuses,
  contactRoles,
  directions,
  type ConflictMatch,
} from "@/features/clients/types/client"

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())
const createdAt = () => timestamp("created_at").defaultNow().notNull()
const optionalText = (name: string) => text(name).default("").notNull()

export const client = pgTable(
  "client",
  {
    id: id(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** Counts up within the Kanzlei and is never used twice. */
    number: integer("number").notNull(),
    type: text("type", { enum: clientTypes }).notNull(),
    /** Display name, derived from the fields below. */
    name: text("name").notNull(),
    salutation: optionalText("salutation"),
    firstName: optionalText("first_name"),
    lastName: optionalText("last_name"),
    companyName: optionalText("company_name"),
    birthDate: date("birth_date"),
    registerNumber: optionalText("register_number"),
    taxId: optionalText("tax_id"),
    email: optionalText("email"),
    phone: optionalText("phone"),
    street: optionalText("street"),
    postalCode: optionalText("postal_code"),
    city: optionalText("city"),
    country: optionalText("country"),
    notes: optionalText("notes"),
    responsibleUserId: text("responsible_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    status: text("status", { enum: clientStatuses }).default("prospect").notNull(),
    conflictStatus: text("conflict_status", { enum: conflictStatuses })
      .default("review")
      .notNull(),
    /** When the client was informed about data protection (Art. 13 GDPR). */
    privacyNoticeOn: date("privacy_notice_on"),
    emailConsentOn: date("email_consent_on"),
    /** End of the mandate; starts the retention period. */
    endedOn: date("ended_on"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at")
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [unique("client_number_unique").on(table.organizationId, table.number)]
)

const clientId = () =>
  text("client_id")
    .notNull()
    .references(() => client.id, { onDelete: "cascade" })

export const clientContact = pgTable(
  "client_contact",
  {
    id: id(),
    clientId: clientId(),
    name: text("name").notNull(),
    role: text("role", { enum: contactRoles }).notNull(),
    email: optionalText("email"),
    phone: optionalText("phone"),
    notes: optionalText("notes"),
    createdAt: createdAt(),
  },
  (table) => [index("client_contact_client_idx").on(table.clientId)]
)

export const clientCommunication = pgTable(
  "client_communication",
  {
    id: id(),
    clientId: clientId(),
    contactId: text("contact_id").references(() => clientContact.id, {
      onDelete: "set null",
    }),
    authorUserId: text("author_user_id").references(() => user.id, { onDelete: "set null" }),
    /** Kept, so the history stays readable without the account. */
    authorName: text("author_name").notNull(),
    channel: text("channel", { enum: channels }).notNull(),
    direction: text("direction", { enum: directions }).notNull(),
    occurredAt: timestamp("occurred_at").notNull(),
    subject: text("subject").notNull(),
    content: optionalText("content"),
    visibleToClient: boolean("visible_to_client").default(false).notNull(),
    /** When the other side has read it: the Kanzlei a message, the client an entry. */
    readAt: timestamp("read_at"),
    createdAt: createdAt(),
  },
  (table) => [index("client_communication_client_idx").on(table.clientId, table.occurredAt)]
)

/** The other side in the client's matters, needed for conflict checks. */
export const clientOpponent = pgTable(
  "client_opponent",
  {
    id: id(),
    clientId: clientId(),
    name: text("name").notNull(),
    note: optionalText("note"),
    createdAt: createdAt(),
  },
  (table) => [index("client_opponent_client_idx").on(table.clientId)]
)

export const clientConflictCheck = pgTable(
  "client_conflict_check",
  {
    id: id(),
    clientId: clientId(),
    status: text("status", { enum: conflictStatuses }).notNull(),
    searchedNames: jsonb("searched_names").$type<string[]>().notNull(),
    matches: jsonb("matches").$type<ConflictMatch[]>().notNull(),
    checkedBy: text("checked_by").notNull(),
    createdAt: createdAt(),
    note: optionalText("note"),
    decidedBy: optionalText("decided_by"),
    decidedAt: timestamp("decided_at"),
  },
  (table) => [index("client_conflict_check_client_idx").on(table.clientId, table.createdAt)]
)

/** An invitation to the portal and, once accepted, the access itself. */
export const clientPortalAccess = pgTable(
  "client_portal_access",
  {
    id: id(),
    clientId: clientId(),
    email: text("email").notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at").notNull(),
    acceptedAt: timestamp("accepted_at"),
    createdAt: createdAt(),
  },
  (table) => [
    unique("client_portal_access_email_unique").on(table.clientId, table.email),
    index("client_portal_access_user_idx").on(table.userId),
  ]
)

/**
 * Who did what. Entries outlive the client as proof of deletion, so they hold
 * the client's number but never their name.
 */
export const clientAuditLog = pgTable(
  "client_audit_log",
  {
    id: id(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    clientId: text("client_id").notNull(),
    clientNumber: integer("client_number").notNull(),
    userId: text("user_id"),
    userName: text("user_name").notNull(),
    action: text("action", { enum: auditActions }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index("client_audit_log_client_idx").on(table.clientId, table.createdAt),
    index("client_audit_log_organization_idx").on(table.organizationId, table.clientNumber),
  ]
)
