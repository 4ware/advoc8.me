import { z } from "zod"
import { conflictStatuses } from "@/features/clients/types/client"
import { taskKinds } from "@/features/tasks/types/task"

export const legalAreas = [
  "labor",
  "construction",
  "inheritance",
  "family",
  "ip",
  "corporate",
  "insolvency",
  "it",
  "medical",
  "tenancy",
  "migration",
  "social",
  "tax",
  "criminal",
  "traffic",
  "insurance",
  "contract",
  "administrative",
  "civil",
  "other",
] as const
export type LegalArea = (typeof legalAreas)[number]
export const legalAreaLabels: Record<LegalArea, string> = {
  labor: "Arbeitsrecht",
  construction: "Bau- und Architektenrecht",
  inheritance: "Erbrecht",
  family: "Familienrecht",
  ip: "Gewerblicher Rechtsschutz und Urheberrecht",
  corporate: "Handels- und Gesellschaftsrecht",
  insolvency: "Insolvenzrecht",
  it: "IT- und Datenschutzrecht",
  medical: "Medizinrecht",
  tenancy: "Miet- und Wohnungseigentumsrecht",
  migration: "Migrationsrecht",
  social: "Sozialrecht",
  tax: "Steuerrecht",
  criminal: "Strafrecht",
  traffic: "Verkehrsrecht",
  insurance: "Versicherungsrecht",
  contract: "Vertragsrecht",
  administrative: "Verwaltungsrecht",
  civil: "Allgemeines Zivilrecht",
  other: "Sonstiges",
}

export const caseStatuses = ["open", "dormant", "closed"] as const
export type CaseStatus = (typeof caseStatuses)[number]
export const caseStatusLabels: Record<CaseStatus, string> = {
  open: "Laufend",
  dormant: "Ruhend",
  closed: "Abgeschlossen",
}

export const partyRoles = [
  "opponent",
  "opposing-counsel",
  "co-party",
  "court",
  "authority",
  "insurer",
  "witness",
  "expert",
  "other",
] as const
export type PartyRole = (typeof partyRoles)[number]
export const partyRoleLabels: Record<PartyRole, string> = {
  opponent: "Gegenseite",
  "opposing-counsel": "Vertretung der Gegenseite",
  "co-party": "Weitere Mandantschaft",
  court: "Gericht",
  authority: "Behörde",
  insurer: "Versicherung",
  witness: "Zeugin oder Zeuge",
  expert: "Sachverständige Person",
  other: "Sonstige Beteiligte",
}

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Bitte höchstens ${max} Zeichen eingeben.` })
const nameSchema = text(200).min(1, { error: "Bitte geben Sie einen Namen ein." })

const caseFields = {
  title: text(200).min(1, { error: "Bitte geben Sie eine Bezeichnung ein." }),
  area: z.enum(legalAreas),
  description: text(10_000),
  /** User id of the responsible team member, or empty. */
  responsibleUserId: z.string(),
  openedOn: z.iso.date({ error: "Bitte geben Sie ein gültiges Datum ein." }),
}
export const caseInputSchema = z.object(caseFields)
export type CaseInput = z.infer<typeof caseInputSchema>

export const createCaseSchema = z.object({
  ...caseFields,
  /** Can't be changed later: documents and deadlines depend on it. */
  clientId: z.string().min(1, { error: "Bitte wählen Sie einen Mandanten aus." }),
  opponents: z.array(nameSchema).max(50),
})
export type CreateCaseValues = z.infer<typeof createCaseSchema>

export const caseStatusSchema = z.object({ status: z.enum(caseStatuses), note: text(1000) })
export type CaseStatusValues = z.infer<typeof caseStatusSchema>

/** What the client sees of the case in the portal. */
export const casePortalSchema = z.object({
  visible: z.boolean(),
  note: text(2000),
  notify: z.boolean(),
})
export type CasePortalValues = z.infer<typeof casePortalSchema>

export const partyInputSchema = z.object({
  role: z.enum(partyRoles),
  name: nameSchema,
  /** Their own file number, such as the court's. */
  reference: text(100),
  email: z.union([z.literal(""), z.email()], {
    error: "Bitte geben Sie eine gültige E-Mail-Adresse ein.",
  }),
  phone: text(50),
  address: text(500),
  notes: text(1000),
})
export type PartyInput = z.infer<typeof partyInputSchema>
export const emptyParty: PartyInput = {
  role: "opponent",
  name: "",
  reference: "",
  email: "",
  phone: "",
  address: "",
  notes: "",
}

export const noteInputSchema = z.object({
  content: text(10_000).min(1, { error: "Bitte geben Sie eine Notiz ein." }),
})
export type NoteInput = z.infer<typeof noteInputSchema>

/** `without-task`: running cases that nobody would be reminded of. */
export const caseFilters = [...caseStatuses, "without-task"] as const
export const caseQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  filter: z.enum(caseFilters).optional(),
  area: z.enum(legalAreas).optional(),
  responsible: z.string().optional(),
  clientId: z.string().optional(),
})
export type CaseQuery = z.infer<typeof caseQuerySchema>
export const CASE_LIST_LIMIT = 100

// Answers of the API. Points in time are milliseconds.

export const caseItemSchema = z.object({
  id: z.string(),
  /** The Kanzlei's file number, such as `12/26`. */
  reference: z.string(),
  title: z.string(),
  area: z.enum(legalAreas),
  status: z.enum(caseStatuses),
  clientId: z.string(),
  clientName: z.string(),
  responsible: z.string().nullable(),
  opponents: z.array(z.string()),
  /** The most urgent open deadline, follow-up, task or appointment. */
  nextTask: z
    .object({ id: z.string(), kind: z.enum(taskKinds), title: z.string(), dueOn: z.string() })
    .nullable(),
  updatedAt: z.number(),
})
export type CaseItem = z.infer<typeof caseItemSchema>
export const caseListSchema = z.object({ cases: z.array(caseItemSchema), total: z.number() })

export const caseSummarySchema = z.object({
  openCases: z.number(),
  recent: z.array(caseItemSchema),
})

export const partySchema = partyInputSchema.extend({ id: z.string(), email: z.string() })
export type Party = z.infer<typeof partySchema>

export const caseNoteSchema = z.object({
  id: z.string(),
  content: z.string(),
  authorName: z.string(),
  createdAt: z.number(),
  canDelete: z.boolean(),
})
export type CaseNote = z.infer<typeof caseNoteSchema>

export const caseLogActions = [
  "created",
  "updated",
  "status-changed",
  "party-added",
  "party-changed",
  "party-removed",
  "note-added",
  "note-deleted",
  "document-added",
  "document-changed",
  "document-shared",
  "document-unshared",
  "document-removed",
  "task-added",
  "task-moved",
  "task-done",
  "task-cancelled",
  "task-reopened",
  "task-removed",
  "time-added",
  "time-changed",
  "time-removed",
  "terms-changed",
  "invoice-drafted",
  "invoice-discarded",
  "invoice-issued",
  "invoice-cancelled",
  "portal-changed",
  "payment-added",
  "payment-reversed",
] as const
export type CaseLogAction = (typeof caseLogActions)[number]
export const caseLogActionLabels: Record<CaseLogAction, string> = {
  created: "Akte angelegt",
  updated: "Angaben geändert",
  "status-changed": "Status geändert",
  "party-added": "Beteiligte hinzugefügt",
  "party-changed": "Beteiligte geändert",
  "party-removed": "Beteiligte entfernt",
  "note-added": "Notiz hinzugefügt",
  "note-deleted": "Notiz gelöscht",
  "document-added": "Dokument hinzugefügt",
  "document-changed": "Dokument geändert",
  "document-shared": "Dokument für den Mandanten freigegeben",
  "document-unshared": "Freigabe eines Dokuments beendet",
  "document-removed": "Dokument entfernt",
  "task-added": "Eintrag hinzugefügt",
  "task-moved": "Datum geändert",
  "task-done": "Erledigt",
  "task-cancelled": "Gestrichen",
  "task-reopened": "Wieder geöffnet",
  "task-removed": "Eintrag entfernt",
  "time-added": "Zeit erfasst",
  "time-changed": "Zeit geändert",
  "time-removed": "Zeit gelöscht",
  "terms-changed": "Vergütung geändert",
  "invoice-drafted": "Rechnungsentwurf angelegt",
  "invoice-discarded": "Rechnungsentwurf verworfen",
  "invoice-issued": "Rechnung gestellt",
  "invoice-cancelled": "Rechnung storniert",
  "portal-changed": "Stand für den Mandanten geändert",
  "payment-added": "Zahlung gebucht",
  "payment-reversed": "Zahlung storniert",
}
export const caseLogEntrySchema = z.object({
  id: z.string(),
  action: z.enum(caseLogActions),
  userName: z.string(),
  detail: z.string(),
  createdAt: z.number(),
})
export type CaseLogEntry = z.infer<typeof caseLogEntrySchema>

export const caseDetailSchema = z.object({
  id: z.string(),
  reference: z.string(),
  status: z.enum(caseStatuses),
  closedOn: z.string().nullable(),
  clientId: z.string(),
  clientName: z.string(),
  conflictStatus: z.enum(conflictStatuses),
  responsible: z.string().nullable(),
  portal: z.object({ visible: z.boolean(), note: z.string(), noteAt: z.number().nullable() }),
  /** The same fields the form edits. */
  data: caseInputSchema,
  parties: z.array(partySchema),
  notes: z.array(caseNoteSchema),
  log: z.array(caseLogEntrySchema),
})
export type CaseDetail = z.infer<typeof caseDetailSchema>

export const caseErrorCodes = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "INVALID_REFERENCE",
  "INVALID_DATE",
  "INVALID_STATUS",
  "CLIENT_ENDED",
  "OPEN_TASKS",
  "FAILED",
] as const
export type CaseErrorCode = (typeof caseErrorCodes)[number]
export const caseErrorSchema = z.object({ code: z.enum(caseErrorCodes) })
