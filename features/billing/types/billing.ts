import { z } from "zod"
import { findFrameFee, findValueFee, MAX_DISPUTE_VALUE } from "@/features/billing/lib/fee-schedule"
import type { MemberPosition } from "@/features/team/types/team"

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Bitte höchstens ${max} Zeichen eingeben.` })
const required = (max: number, error: string) => text(max).min(1, { error })
const day = z.iso.date({ error: "Bitte geben Sie ein gültiges Datum ein." })
const optionalDay = z.union([z.literal(""), day])
/** Whole cents, at most a million euros. */
const cents = z.int().min(0).max(100_000_000)
const disputeValue = z.int().min(1).max(MAX_DISPUTE_VALUE)

// Settings of the Kanzlei

export const vatModes = ["standard", "small-business"] as const
export type VatMode = (typeof vatModes)[number]
export const vatModeLabels: Record<VatMode, string> = {
  standard: "Mit 19 % Umsatzsteuer",
  "small-business": "Kleinunternehmer (§ 19 UStG)",
}
export const VAT_RATE = 19

export const settingsSchema = z.object({
  street: required(200, "Bitte geben Sie Straße und Hausnummer ein."),
  postalCode: required(20, "Bitte geben Sie die Postleitzahl ein."),
  city: required(100, "Bitte geben Sie den Ort ein."),
  /** Steuernummer or USt-IdNr. */
  taxNumber: required(50, "Bitte geben Sie die Steuernummer oder USt-IdNr. ein."),
  vatMode: z.enum(vatModes),
  accountHolder: text(200),
  iban: text(42).refine((value) => isIban(normalizeIban(value)), { error: "Bitte geben Sie eine gültige IBAN ein." }),
  bankName: text(200),
  paymentDays: z.int().min(0).max(90),
})
export type BillingSettings = z.infer<typeof settingsSchema>
export const settingsAnswerSchema = z.object({
  settings: settingsSchema.nullable(),
  canManage: z.boolean(),
})

export const normalizeIban = (value: string) => value.replaceAll(" ", "").toUpperCase()

/** ISO 13616: moved four characters, letters as numbers, remainder 1. */
export function isIban(value: string) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(value)) return false
  if (value.startsWith("DE") && value.length !== 22) return false
  const digits = (value.slice(4) + value.slice(0, 4)).replace(/[A-Z]/g, (letter) =>
    String(letter.charCodeAt(0) - 55)
  )
  return BigInt(digits) % BigInt(97) === BigInt(1)
}

// How a case is billed

export const billingModels = ["rvg", "hourly", "flat"] as const
export type BillingModel = (typeof billingModels)[number]
export const billingModelLabels: Record<BillingModel, string> = {
  rvg: "Gesetzliche Vergütung (RVG)",
  hourly: "Stundensatz",
  flat: "Pauschale",
}
/** Each started interval is billed. */
export const increments = [1, 5, 6, 10] as const

/** Whole cents by the position of who works; null if there is no rate. */
export const ratesSchema = z.object({
  lawyer: cents.nullable(),
  employee: cents.nullable(),
  trainee: cents.nullable(),
} satisfies Record<MemberPosition, z.ZodType>)
export type Rates = z.infer<typeof ratesSchema>
export const clientRatesSchema = z.object({
  /** Null takes the usual one of the Kanzlei. */
  rates: ratesSchema,
  usualRates: ratesSchema,
})
export const saveClientRatesSchema = z.object({
  rates: ratesSchema,
  /** Also changes times already recorded, but not yet billed. */
  applyRate: z.boolean(),
})

const termsFields = z.object({
    model: z.enum(billingModels),
    /** Gegenstandswert. */
    disputeValue: disputeValue.nullable(),
    /** For everyone who works on the case; 0 takes the client's rates. */
    hourlyRate: cents,
    increment: z.literal(increments),
    flatFee: cents,
    /** When the agreement was made in text form; empty until then. */
    agreedOn: optionalDay,
    note: text(2000),
  })
export const termsSchema = termsFields.superRefine(({ model, flatFee }, ctx) => {
    if (model === "flat" && !flatFee) {
      ctx.addIssue({ code: "custom", path: ["flatFee"], message: "Bitte geben Sie die Pauschale ein." })
    }
  })
export type Terms = z.infer<typeof termsSchema>
/** With the rates that apply in the case, wherever they come from. */
export const caseTermsSchema = termsFields.extend({ rates: ratesSchema })
export type CaseTerms = z.infer<typeof caseTermsSchema>
export const saveTermsSchema = z.object({
  terms: termsSchema,
  /** Also bills times already recorded, but not yet billed, at the new rate. */
  applyRate: z.boolean(),
})
export const defaultTerms: Terms = {
  model: "rvg",
  disputeValue: null,
  hourlyRate: 0,
  increment: 6,
  flatFee: 0,
  agreedOn: "",
  note: "",
}

// Time

export const activities = [
  "meeting",
  "call",
  "correspondence",
  "drafting",
  "research",
  "file-review",
  "hearing",
  "travel",
  "other",
] as const
export type Activity = (typeof activities)[number]
export const activityLabels: Record<Activity, string> = {
  meeting: "Besprechung",
  call: "Telefonat",
  correspondence: "Korrespondenz",
  drafting: "Schriftsatz oder Vertrag",
  research: "Recherche",
  "file-review": "Aktenstudium",
  hearing: "Termin bei Gericht oder Behörde",
  travel: "Reisezeit",
  other: "Sonstiges",
}

export const timeInputSchema = z.object({
  performedOn: day,
  activity: z.enum(activities),
  description: required(1000, "Bitte beschreiben Sie die Tätigkeit."),
  minutes: z
    .int({ error: "Bitte geben Sie die Dauer an." })
    .min(1, { error: "Bitte geben Sie die Dauer an." })
    .max(24 * 60, { error: "Bitte höchstens 24 Stunden eingeben." }),
  billable: z.boolean(),
  /** Null takes the rate of the case. */
  hourlyRate: cents.nullable(),
})
export type TimeInput = z.infer<typeof timeInputSchema>
/** Time belongs to a case or, until it is assigned to one, directly to a client. */
export const createTimeSchema = timeInputSchema
  .extend({
    caseId: z.string().optional(),
    clientId: z.string().optional(),
    /** Ends the user's timer of the case, whose time this is. */
    fromTimer: z.boolean(),
  })
  .refine(({ caseId, clientId }) => Boolean(caseId) !== Boolean(clientId), { path: ["caseId"] })
  .refine(({ caseId, fromTimer }) => caseId || !fromTimer, { path: ["fromTimer"] })
export type CreateTimeValues = z.infer<typeof createTimeSchema>
export const updateTimeSchema = timeInputSchema.extend({
  /** Assigns time without a case to one of its client's cases. */
  caseId: z.string().optional(),
})
export type UpdateTimeValues = z.infer<typeof updateTimeSchema>

export const timeQuerySchema = z.object({
  caseId: z.string().optional(),
  clientId: z.string().optional(),
  person: z.string().optional(),
  state: z.enum(["unbilled", "billed", "unassigned"]).optional(),
})
export type TimeQuery = z.infer<typeof timeQuerySchema>

export const timeEntrySchema = z.object({
  id: z.string(),
  clientId: z.string(),
  clientName: z.string(),
  /** Null for time without a case. */
  caseId: z.string().nullable(),
  caseReference: z.string().nullable(),
  caseTitle: z.string().nullable(),
  performedOn: z.string(),
  activity: z.enum(activities),
  description: z.string(),
  minutes: z.number(),
  billable: z.boolean(),
  hourlyRate: z.number(),
  userName: z.string(),
  invoiceId: z.string().nullable(),
  canEdit: z.boolean(),
})
export type TimeEntry = z.infer<typeof timeEntrySchema>
export const TIME_LIST_LIMIT = 200
export const timeListSchema = z.object({
  entries: z.array(timeEntrySchema),
  total: z.number(),
  minutes: z.number(),
  /** Of the billable ones. */
  billableMinutes: z.number(),
})

export const timerSchema = z.object({
  caseId: z.string(),
  caseReference: z.string(),
  caseTitle: z.string(),
  isRunning: z.boolean(),
  /** At the time of the answer. */
  seconds: z.number(),
})
export type Timer = z.infer<typeof timerSchema>

// Invoices

export const invoiceKinds = ["advance", "interim", "final", "cancellation"] as const
export type InvoiceKind = (typeof invoiceKinds)[number]
export const invoiceKindLabels: Record<InvoiceKind, string> = {
  advance: "Vorschussrechnung",
  interim: "Zwischenrechnung",
  final: "Schlussrechnung",
  cancellation: "Stornorechnung",
}
export const invoiceStatuses = ["draft", "issued", "cancelled"] as const
export type InvoiceStatus = (typeof invoiceStatuses)[number]

export const absences = ["short", "medium", "long"] as const
const note = text(300)
export const itemSchema = z.discriminatedUnion("type", [
  z
    .object({ type: z.literal("value-fee"), vv: z.string(), value: disputeValue, rate: z.int(), note })
    .refine(
      ({ vv, rate }) => {
        const fee = findValueFee(vv)
        return fee && rate >= (fee.min ?? fee.rate) && rate <= (fee.max ?? fee.rate)
      },
      { error: "Dieser Satz ist für die Gebühr nicht vorgesehen." }
    ),
  z
    .object({ type: z.literal("frame-fee"), vv: z.string(), amount: cents, note })
    .refine(
      ({ vv, amount }) => {
        const fee = findFrameFee(vv)
        return fee && amount >= fee.min && amount <= fee.max
      },
      { error: "Der Betrag liegt außerhalb des Gebührenrahmens." }
    ),
  /** Anrechnung of a Geschäftsgebühr, at most 0,75 (Vorbemerkung 3 Abs. 4 VV). */
  z.object({
    type: z.literal("credit"),
    value: disputeValue,
    rate: z.int().min(1).max(75, { error: "Angerechnet werden höchstens 0,75." }),
    note,
  }),
  /** Nr. 7002 for the fees above it, back to the previous one. */
  z.object({ type: z.literal("postal") }),
  z.object({ type: z.literal("copies"), pages: z.int().min(1).max(100_000) }),
  z.object({ type: z.literal("distance"), km: z.int().min(1).max(100_000) }),
  z.object({ type: z.literal("absence"), duration: z.enum(absences) }),
  z.object({
    type: z.literal("custom"),
    label: required(300, "Bitte geben Sie eine Bezeichnung ein."),
    amount: cents,
    /** Court fees and the like are passed on without VAT. */
    taxable: z.boolean(),
  }),
])
export type InvoiceItem = z.infer<typeof itemSchema>

export const draftSchema = z.object({
  items: z.array(itemSchema).max(100),
  entryIds: z.array(z.string()).max(1000),
  serviceFrom: optionalDay,
  serviceTo: optionalDay,
  introduction: text(2000),
})
export type DraftInput = z.infer<typeof draftSchema>

export const createInvoiceSchema = z.object({
  caseId: z.string(),
  kind: z.enum(["advance", "interim", "final"]),
})
export type CreateInvoiceValues = z.infer<typeof createInvoiceSchema>
/** The total the user has seen; issuing fails if it has changed since. */
export const issueSchema = z.object({ expectedDue: z.int() })
export const cancelInvoiceSchema = z.object({
  reason: required(500, "Bitte geben Sie einen Grund ein."),
})

export const lineSchema = z.object({
  vv: z.string(),
  label: z.string(),
  /** How the amount comes about. */
  detail: z.string(),
  amount: z.number(),
  taxable: z.boolean(),
})
export type InvoiceLine = z.infer<typeof lineSchema>
export const timeLineSchema = z.object({
  id: z.string(),
  performedOn: z.string(),
  activity: z.enum(activities),
  description: z.string(),
  userName: z.string(),
  minutes: z.number(),
  hourlyRate: z.number(),
  amount: z.number(),
})
export type TimeLine = z.infer<typeof timeLineSchema>
/** What was received on an advance invoice, split into net and VAT. */
export const deductionSchema = z.object({
  invoiceId: z.string(),
  number: z.string(),
  issuedOn: z.string(),
  net: z.number(),
  vat: z.number(),
  gross: z.number(),
})
export type Deduction = z.infer<typeof deductionSchema>
export const calculationSchema = z.object({
  lines: z.array(lineSchema),
  times: z.array(timeLineSchema),
  vatRate: z.number(),
  taxableNet: z.number(),
  untaxedNet: z.number(),
  vat: z.number(),
  gross: z.number(),
  deductions: z.array(deductionSchema),
  /** What is left to pay; negative if the advances were higher. */
  due: z.number(),
})
export type InvoiceCalculation = z.infer<typeof calculationSchema>

export const paymentInputSchema = z.object({
  kind: z.enum(["received", "refunded"]),
  amount: cents.min(1, { error: "Bitte geben Sie einen Betrag ein." }),
  paidOn: day,
  note: text(300),
})
export type PaymentInput = z.infer<typeof paymentInputSchema>
export const paymentSchema = z.object({
  id: z.string(),
  /** Negative for refunds. */
  amount: z.number(),
  paidOn: z.string(),
  note: z.string(),
  createdBy: z.string(),
  reversedBy: z.string().nullable(),
})
export type Payment = z.infer<typeof paymentSchema>

export const invoiceItemSchema = z.object({
  id: z.string(),
  number: z.string().nullable(),
  kind: z.enum(invoiceKinds),
  status: z.enum(invoiceStatuses),
  caseId: z.string(),
  caseReference: z.string(),
  caseTitle: z.string(),
  clientId: z.string(),
  clientName: z.string(),
  issuedOn: z.string().nullable(),
  dueOn: z.string().nullable(),
  due: z.number(),
  received: z.number(),
  /** Still to be paid; negative if too much was paid. */
  open: z.number(),
  isOverdue: z.boolean(),
})
export type InvoiceListItem = z.infer<typeof invoiceItemSchema>

export const invoiceQuerySchema = z.object({
  view: z.enum(["open", "all"]),
  caseId: z.string().optional(),
  search: z.string().trim().max(200).optional(),
})
export type InvoiceQuery = z.infer<typeof invoiceQuerySchema>
export const INVOICE_LIST_LIMIT = 100
export const invoiceListSchema = z.object({
  invoices: z.array(invoiceItemSchema),
  total: z.number(),
  /** Sums of everything found, not only of the invoices listed. */
  openSum: z.number(),
  overdueSum: z.number(),
})

export const invoiceDetailSchema = invoiceItemSchema.extend({
  /** What the draft is made of; null once issued. */
  draft: draftSchema.nullable(),
  /** Times that could be on the draft, including those that are. */
  availableTimes: z.array(timeLineSchema),
  calculation: calculationSchema,
  serviceFrom: z.string(),
  serviceTo: z.string(),
  introduction: z.string(),
  terms: termsSchema,
  caseOpenedOn: z.string(),
  isCompany: z.boolean(),
  hasSettings: z.boolean(),
  hasAddress: z.boolean(),
  payments: z.array(paymentSchema),
  documentId: z.string().nullable(),
  cancelReason: z.string(),
  /** The other invoice of a cancellation, in both directions. */
  related: z.object({ id: z.string(), number: z.string() }).nullable(),
  /** The final invoice that has settled this advance. */
  settledBy: z.object({ id: z.string(), number: z.string() }).nullable(),
})
export type InvoiceDetail = z.infer<typeof invoiceDetailSchema>

export const billingErrorCodes = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "INVALID_DATE",
  "CASE_CLOSED",
  "HAS_CASE",
  "NO_TIMER",
  "RATE_MISSING",
  "BILLED",
  "TIMES_CHANGED",
  "INTERIM_NOT_HOURLY",
  "NOT_A_DRAFT",
  "NOT_ISSUED",
  "SETTINGS_MISSING",
  "ADDRESS_MISSING",
  "PERIOD_MISSING",
  "EMPTY",
  "CHANGED",
  "HAS_PAYMENTS",
  "SETTLED",
  "REFUND_TOO_HIGH",
  "FAILED",
] as const
export type BillingErrorCode = (typeof billingErrorCodes)[number]
export const billingErrorSchema = z.object({ code: z.enum(billingErrorCodes) })
