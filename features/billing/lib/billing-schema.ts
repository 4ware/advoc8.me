import { sql } from "drizzle-orm"
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  type AnyPgColumn,
} from "drizzle-orm/pg-core"
import { organization, user } from "@/features/auth/lib/auth-schema"
import {
  activities,
  billingModels,
  invoiceKinds,
  invoiceStatuses,
  vatModes,
  type InvoiceCalculation,
  type InvoiceItem,
} from "@/features/billing/types/billing"
import { legalCase } from "@/features/cases/lib/case-schema"
import { client } from "@/features/clients/lib/client-schema"
import { document } from "@/features/documents/lib/document-schema"
import { memberPositions } from "@/features/team/types/team"

// All amounts are whole cents.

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
const caseId = () =>
  text("case_id")
    .notNull()
    .references(() => legalCase.id, { onDelete: "cascade" })

/** What the Kanzlei prints on its invoices. */
export const billingSettings = pgTable("billing_settings", {
  organizationId: organizationId().primaryKey(),
  street: text("street").notNull(),
  postalCode: text("postal_code").notNull(),
  city: text("city").notNull(),
  taxNumber: text("tax_number").notNull(),
  vatMode: text("vat_mode", { enum: vatModes }).notNull(),
  accountHolder: optionalText("account_holder"),
  iban: text("iban").notNull(),
  bankName: optionalText("bank_name"),
  paymentDays: integer("payment_days").notNull(),
})

/** How a case is billed; without a row by the RVG. An hourly rate of 0 takes the client's. */
export const billingTerms = pgTable("billing_terms", {
  caseId: caseId().primaryKey(),
  model: text("model", { enum: billingModels }).notNull(),
  disputeValue: bigint("dispute_value", { mode: "number" }),
  hourlyRate: integer("hourly_rate").notNull(),
  increment: integer("increment").notNull(),
  flatFee: integer("flat_fee").notNull(),
  agreedOn: date("agreed_on"),
  note: optionalText("note"),
})

/** The usual hourly rates of the Kanzlei by position. */
export const organizationRate = pgTable(
  "organization_rate",
  {
    organizationId: organizationId(),
    position: text("position", { enum: memberPositions }).notNull(),
    hourlyRate: integer("hourly_rate").notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.position] })]
)

/** A client's hourly rates by position; without a row the usual one applies. */
export const clientRate = pgTable(
  "client_rate",
  {
    clientId: text("client_id")
      .notNull()
      .references(() => client.id, { onDelete: "cascade" }),
    position: text("position", { enum: memberPositions }).notNull(),
    hourlyRate: integer("hourly_rate").notNull(),
  },
  (table) => [primaryKey({ columns: [table.clientId, table.position] })]
)

export const invoice = pgTable(
  "invoice",
  {
    id: id(),
    organizationId: organizationId(),
    clientId: text("client_id")
      .notNull()
      .references(() => client.id, { onDelete: "cascade" }),
    caseId: caseId(),
    kind: text("kind", { enum: invoiceKinds }).notNull(),
    status: text("status", { enum: invoiceStatuses }).default("draft").notNull(),
    /** Consecutive; given out when the invoice is issued. */
    number: text("number"),
    items: jsonb("items").$type<InvoiceItem[]>().notNull(),
    serviceFrom: date("service_from"),
    serviceTo: date("service_to"),
    introduction: optionalText("introduction"),
    issuedOn: date("issued_on"),
    dueOn: date("due_on"),
    due: bigint("due", { mode: "number" }).default(0).notNull(),
    /** Everything as printed. Never changes once the invoice is issued. */
    snapshot: jsonb("snapshot").$type<InvoiceSnapshot>(),
    documentId: text("document_id").references(() => document.id, { onDelete: "set null" }),
    /** On an advance: the final invoice that deducts it. */
    settledById: text("settled_by_id").references((): AnyPgColumn => invoice.id, {
      onDelete: "set null",
    }),
    /** On a cancellation: the invoice it cancels. */
    cancelsId: text("cancels_id").references((): AnyPgColumn => invoice.id, {
      onDelete: "cascade",
    }),
    cancelReason: optionalText("cancel_reason"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    unique("invoice_number_unique").on(table.organizationId, table.number),
    index("invoice_case_idx").on(table.caseId),
    index("invoice_client_idx").on(table.clientId),
  ]
)

export type InvoiceSnapshot = {
  sender: {
    name: string
    street: string
    postalCode: string
    city: string
    taxNumber: string
    isSmallBusiness: boolean
    accountHolder: string
    iban: string
    bankName: string
  }
  recipient: { name: string; street: string; postalCode: string; city: string; country: string }
  caseReference: string
  caseTitle: string
  calculation: InvoiceCalculation
  /** Number and day of the invoice a cancellation is about. */
  cancels: { number: string; issuedOn: string } | null
}

/** Last number given out per year, so that none is missing or used twice. */
export const invoiceCounter = pgTable(
  "invoice_counter",
  {
    organizationId: organizationId(),
    year: integer("year").notNull(),
    last: integer("last").notNull(),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.year] })]
)

/** Never deleted; a mistake is reversed and stays visible. */
export const invoicePayment = pgTable(
  "invoice_payment",
  {
    id: id(),
    invoiceId: text("invoice_id")
      .notNull()
      .references(() => invoice.id, { onDelete: "cascade" }),
    /** Negative for refunds. */
    amount: integer("amount").notNull(),
    paidOn: date("paid_on").notNull(),
    note: optionalText("note"),
    createdBy: text("created_by").notNull(),
    createdAt: createdAt(),
    reversedBy: text("reversed_by"),
    reversedAt: timestamp("reversed_at"),
  },
  (table) => [index("invoice_payment_invoice_idx").on(table.invoiceId)]
)

export const timeEntry = pgTable(
  "time_entry",
  {
    id: id(),
    caseId: text("case_id").references(() => legalCase.id, { onDelete: "cascade" }),
    /** Only while the time has no case; afterwards the client is that of the case. */
    clientId: text("client_id").references(() => client.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    /** Kept, so invoices stay readable without the account. */
    userName: text("user_name").notNull(),
    performedOn: date("performed_on").notNull(),
    activity: text("activity", { enum: activities }).notNull(),
    description: text("description").notNull(),
    minutes: integer("minutes").notNull(),
    billable: boolean("billable").notNull(),
    hourlyRate: integer("hourly_rate").notNull(),
    /** The invoice or draft it is on; it can't be changed meanwhile. */
    invoiceId: text("invoice_id").references(() => invoice.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (table) => [
    check("time_entry_owner_check", sql`num_nonnulls(${table.caseId}, ${table.clientId}) = 1`),
    index("time_entry_case_idx").on(table.caseId, table.performedOn),
    index("time_entry_client_idx").on(table.clientId, table.performedOn),
    index("time_entry_invoice_idx").on(table.invoiceId),
  ]
)

/** One timer per person and case; only one per person runs at a time. */
export const caseTimer = pgTable(
  "case_timer",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    caseId: caseId(),
    /** Null while paused. */
    startedAt: timestamp("started_at"),
    /** From before the last start. */
    seconds: integer("seconds").default(0).notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.caseId] })]
)
