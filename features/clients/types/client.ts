import { z } from "zod"
import { emailSchema } from "@/features/auth/types/auth"

export const clientTypes = ["person", "company"] as const
export const clientTypeLabels = { person: "Privatperson", company: "Unternehmen" } as const

export const clientStatuses = ["prospect", "active", "ended"] as const
export type ClientStatus = (typeof clientStatuses)[number]
export const clientStatusLabels: Record<ClientStatus, string> = {
  prospect: "Anfrage",
  active: "Aktiv",
  ended: "Beendet",
}

/** `review`: the last check found names that someone has to look at. */
export const conflictStatuses = ["review", "clear", "conflict"] as const
export type ConflictStatus = (typeof conflictStatuses)[number]
export const conflictStatusLabels: Record<ConflictStatus, string> = {
  review: "Prüfung offen",
  clear: "Kein Konflikt",
  conflict: "Konflikt",
}

export const contactRoles = [
  "contact",
  "management",
  "representative",
  "relative",
  "accounting",
  "other",
] as const
export const contactRoleLabels: Record<(typeof contactRoles)[number], string> = {
  contact: "Ansprechpartner",
  management: "Geschäftsführung",
  representative: "Bevollmächtigte Person",
  relative: "Angehörige Person",
  accounting: "Buchhaltung",
  other: "Sonstiger Kontakt",
}

export const channels = ["email", "phone", "letter", "meeting", "portal", "note"] as const
export type Channel = (typeof channels)[number]
export const channelLabels: Record<Channel, string> = {
  email: "E-Mail",
  phone: "Telefonat",
  letter: "Brief",
  meeting: "Besprechung",
  portal: "Portalnachricht",
  note: "Interne Notiz",
}

export const directions = ["inbound", "outbound"] as const
export const directionLabels = { inbound: "Eingehend", outbound: "Ausgehend" } as const

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Bitte höchstens ${max} Zeichen eingeben.` })
const requiredText = (max: number, error: string) => text(max).min(1, { error })
const optionalEmail = z.union([z.literal(""), emailSchema], {
  error: "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
})
const dateError = { error: "Bitte geben Sie ein gültiges Datum ein." }
/** `YYYY-MM-DD`, or empty when unknown. */
const optionalDate = z.union([z.literal(""), z.iso.date()], dateError)

const clientFields = {
  type: z.enum(clientTypes),
  salutation: text(50),
  firstName: text(100),
  lastName: text(100),
  companyName: text(200),
  birthDate: optionalDate,
  registerNumber: text(100),
  taxId: text(50),
  email: optionalEmail,
  phone: text(50),
  street: text(200),
  postalCode: text(20),
  city: text(100),
  country: text(100),
  notes: text(5000),
  /** User id of the responsible team member, or empty. */
  responsibleUserId: z.string(),
  privacyNoticeOn: optionalDate,
  emailConsentOn: optionalDate,
}

type Names = { type: string; lastName: string; companyName: string }

function checkNames(client: Names, ctx: z.RefinementCtx) {
  if (client.type === "person" && !client.lastName) {
    ctx.addIssue({
      code: "custom",
      path: ["lastName"],
      message: "Bitte geben Sie den Nachnamen ein.",
    })
  }
  if (client.type === "company" && !client.companyName) {
    ctx.addIssue({
      code: "custom",
      path: ["companyName"],
      message: "Bitte geben Sie den Firmennamen ein.",
    })
  }
}

export const clientInputSchema = z.object(clientFields).superRefine(checkNames)
export type ClientInput = z.infer<typeof clientInputSchema>

const nameSchema = requiredText(200, "Bitte geben Sie einen Namen ein.")

export const createClientSchema = z
  .object({ ...clientFields, opponents: z.array(nameSchema).max(50) })
  .superRefine(checkNames)
export type CreateClientValues = z.infer<typeof createClientSchema>

export const emptyClient: ClientInput = {
  type: "person",
  salutation: "",
  firstName: "",
  lastName: "",
  companyName: "",
  birthDate: "",
  registerNumber: "",
  taxId: "",
  email: "",
  phone: "",
  street: "",
  postalCode: "",
  city: "",
  country: "Deutschland",
  notes: "",
  responsibleUserId: "",
  privacyNoticeOn: "",
  emailConsentOn: "",
}

export const contactInputSchema = z.object({
  name: nameSchema,
  role: z.enum(contactRoles),
  email: optionalEmail,
  phone: text(50),
  notes: text(1000),
})
export type ContactInput = z.infer<typeof contactInputSchema>

export const communicationInputSchema = z.object({
  channel: z.enum(channels),
  direction: z.enum(directions),
  occurredOn: z.iso.date(dateError),
  /** One of the client's contacts, or empty for the client themselves. */
  contactId: z.string(),
  subject: requiredText(200, "Bitte geben Sie einen Betreff ein."),
  content: text(10000),
  visibleToClient: z.boolean(),
})
export type CommunicationInput = z.infer<typeof communicationInputSchema>

export const opponentInputSchema = z.object({ name: nameSchema, note: text(500) })
export type OpponentInput = z.infer<typeof opponentInputSchema>

export const conflictSearchSchema = z.object({
  clientName: text(300),
  opponents: z.array(nameSchema).max(50),
})
export type ConflictSearch = z.infer<typeof conflictSearchSchema>

export const conflictDecisionSchema = z.object({
  result: z.enum(["clear", "conflict"]),
  note: requiredText(2000, "Bitte begründen Sie die Entscheidung."),
})
export type ConflictDecision = z.infer<typeof conflictDecisionSchema>

export const statusInputSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("active") }),
  z.object({ status: z.literal("ended"), endedOn: z.iso.date(dateError) }),
])
export type StatusInput = z.infer<typeof statusInputSchema>

export const portalInviteSchema = z.object({ email: emailSchema })
export type PortalInviteValues = z.infer<typeof portalInviteSchema>

// Answers of the API. Points in time are milliseconds.

const nameRoles = ["client", "contact", "opponent"] as const
export type NameRole = (typeof nameRoles)[number]

export const conflictMatchSchema = z.object({
  searchedName: z.string(),
  searchedAs: z.enum(["client", "opponent"]),
  matchedName: z.string(),
  matchedAs: z.enum(nameRoles),
  clientId: z.string(),
  clientName: z.string(),
  clientNumber: z.number(),
  exact: z.boolean(),
  /** Opposite sides; otherwise it may just be the same person again. */
  critical: z.boolean(),
})
export type ConflictMatch = z.infer<typeof conflictMatchSchema>

export const conflictMatchesSchema = z.array(conflictMatchSchema)

export const conflictCheckSchema = z.object({
  id: z.string(),
  status: z.enum(conflictStatuses),
  matches: conflictMatchesSchema,
  searchedNames: z.array(z.string()),
  checkedBy: z.string(),
  checkedAt: z.number(),
  note: z.string(),
  decidedBy: z.string(),
  decidedAt: z.number().nullable(),
})
export type ConflictCheck = z.infer<typeof conflictCheckSchema>

export const clientListItemSchema = z.object({
  id: z.string(),
  number: z.number(),
  name: z.string(),
  type: z.enum(clientTypes),
  email: z.string(),
  phone: z.string(),
  city: z.string(),
  status: z.enum(clientStatuses),
  conflictStatus: z.enum(conflictStatuses),
  responsible: z.string().nullable(),
  deletionDue: z.boolean(),
})
export type ClientListItem = z.infer<typeof clientListItemSchema>

export const CLIENT_LIST_LIMIT = 100
export const clientFilters = [...clientStatuses, "deletion-due"] as const
export const clientListQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  filter: z.enum(clientFilters).optional(),
})
export type ClientListQuery = z.infer<typeof clientListQuerySchema>
export const clientListSchema = z.object({
  clients: z.array(clientListItemSchema),
  /** Can be higher than the number of clients returned. */
  total: z.number(),
})

export const contactSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.enum(contactRoles),
  email: z.string(),
  phone: z.string(),
  notes: z.string(),
})
export type Contact = z.infer<typeof contactSchema>

export const communicationSchema = z.object({
  id: z.string(),
  channel: z.enum(channels),
  direction: z.enum(directions),
  occurredAt: z.number(),
  subject: z.string(),
  content: z.string(),
  contactName: z.string().nullable(),
  authorName: z.string(),
  visibleToClient: z.boolean(),
  /** When the other side has read it; null if it has not, or cannot see it. */
  readAt: z.number().nullable(),
  canDelete: z.boolean(),
})
export type Communication = z.infer<typeof communicationSchema>

export const opponentSchema = z.object({ id: z.string(), name: z.string(), note: z.string() })
export type Opponent = z.infer<typeof opponentSchema>

export const portalAccessSchema = z.object({
  id: z.string(),
  email: z.string(),
  expiresAt: z.number(),
  acceptedAt: z.number().nullable(),
  expired: z.boolean(),
})
export type PortalAccess = z.infer<typeof portalAccessSchema>

export const clientDetailSchema = z.object({
  id: z.string(),
  number: z.number(),
  name: z.string(),
  status: z.enum(clientStatuses),
  conflictStatus: z.enum(conflictStatuses),
  createdAt: z.number(),
  endedOn: z.string().nullable(),
  /** Last day of the retention period; null until the mandate has ended. */
  retainedUntil: z.string().nullable(),
  deletable: z.boolean(),
  /** Owners and admins may export and delete. */
  canManage: z.boolean(),
  /** The same fields the form edits. */
  data: z.object(clientFields),
  contacts: z.array(contactSchema),
  communications: z.array(communicationSchema),
  opponents: z.array(opponentSchema),
  conflictCheck: conflictCheckSchema.nullable(),
  portalAccess: z.array(portalAccessSchema),
})
export type ClientDetail = z.infer<typeof clientDetailSchema>

export const auditActions = [
  "created",
  "viewed",
  "updated",
  "status-changed",
  "contacts-changed",
  "communication-added",
  "communication-deleted",
  "opponents-changed",
  "conflict-checked",
  "conflict-decided",
  "portal-invited",
  "portal-joined",
  "portal-revoked",
  "exported",
  "exported-by-client",
  "document-added",
  "document-changed",
  "document-shared",
  "document-unshared",
  "document-deleted",
  "document-read-by-client",
  "document-analyzed",
  "ai-draft",
  "intake-requested",
  "intake-withdrawn",
  "intake-submitted",
  "intake-accepted",
  "case-added",
  "case-changed",
  "billing-changed",
  "deleted",
] as const
export type AuditAction = (typeof auditActions)[number]
export const auditActionLabels: Record<AuditAction, string> = {
  created: "Mandant angelegt",
  viewed: "Daten eingesehen",
  updated: "Stammdaten geändert",
  "status-changed": "Status geändert",
  "contacts-changed": "Kontakte geändert",
  "communication-added": "Eintrag zur Historie hinzugefügt",
  "communication-deleted": "Eintrag aus der Historie gelöscht",
  "opponents-changed": "Gegenseite geändert",
  "conflict-checked": "Konfliktprüfung durchgeführt",
  "conflict-decided": "Konfliktprüfung entschieden",
  "portal-invited": "Zum Portal eingeladen",
  "portal-joined": "Portalzugang aktiviert",
  "portal-revoked": "Portalzugang entzogen",
  exported: "Datenauskunft erstellt",
  "exported-by-client": "Daten über das Portal heruntergeladen",
  "document-added": "Dokument hinzugefügt",
  "document-changed": "Dokument geändert",
  "document-shared": "Dokument freigegeben",
  "document-unshared": "Freigabe eines Dokuments beendet",
  "document-deleted": "Dokument entfernt",
  "document-read-by-client": "Dokument über das Portal geöffnet",
  "document-analyzed": "Dokument mit KI ausgewertet",
  "ai-draft": "Text mit KI entworfen",
  "intake-requested": "Mandatsaufnahme angefordert",
  "intake-withdrawn": "Mandatsaufnahme zurückgezogen",
  "intake-submitted": "Mandatsaufnahme ausgefüllt",
  "intake-accepted": "Mandatsaufnahme übernommen",
  "case-added": "Akte angelegt",
  "case-changed": "Akte geändert",
  "billing-changed": "Abrechnung geändert",
  deleted: "Mandant gelöscht",
}

/** What clients did in the portal that nobody in the Kanzlei has looked at yet. */
export const portalNewsSchema = z.array(
  z.object({
    clientId: z.string(),
    clientName: z.string(),
    messages: z.number(),
    documents: z.number(),
    hasIntake: z.boolean(),
  })
)
export type PortalNews = z.infer<typeof portalNewsSchema>

export const activitySchema = z.array(
  z.object({
    id: z.string(),
    action: z.enum(auditActions),
    userName: z.string(),
    createdAt: z.number(),
  })
)
export type Activity = z.infer<typeof activitySchema>

export const colleaguesSchema = z.array(z.object({ userId: z.string(), name: z.string() }))

export const dataExportSchema = z.object({
  fileName: z.string(),
  data: z.record(z.string(), z.unknown()),
})
export type DataExport = z.infer<typeof dataExportSchema>

export const clientErrorCodes = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT_OPEN",
  "INVALID_STATUS",
  "INVALID_DATE",
  "INVALID_REFERENCE",
  "RETENTION_PERIOD",
  "OPEN_DEADLINES",
  "OPEN_CASES",
  "RETAINED_INVOICES",
  "ALREADY_INVITED",
  "NO_PORTAL_ACCESS",
  "PROTECTED_ENTRY",
  "INVITATION_INVALID",
  "FAILED",
] as const
export type ClientErrorCode = (typeof clientErrorCodes)[number]
export const clientErrorSchema = z.object({ code: z.enum(clientErrorCodes) })
