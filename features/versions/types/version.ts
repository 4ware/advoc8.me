import { z } from "zod"

export const versionedEntities = ["client", "case", "document", "task"] as const
export type VersionedEntity = (typeof versionedEntities)[number]
export const versionedEntityLabels: Record<VersionedEntity, string> = {
  client: "Mandant",
  case: "Akte",
  document: "Dokument",
  task: "Frist oder Aufgabe",
}

export const versionActions = ["created", "updated", "deleted"] as const
export type VersionAction = (typeof versionActions)[number]
export const versionActionLabels: Record<VersionAction, string> = {
  created: "Angelegt",
  updated: "Geändert",
  deleted: "Gelöscht",
}

/** Everything a version can hold, in the order it is shown. */
export const versionFieldLabels = {
  reference: "Aktenzeichen",
  kind: "Art",
  type: "Mandantenart",
  title: "Bezeichnung",
  salutation: "Anrede",
  firstName: "Vorname",
  lastName: "Nachname",
  companyName: "Firma",
  birthDate: "Geburtsdatum",
  registerNumber: "Registernummer",
  taxId: "Steuernummer",
  email: "E-Mail",
  phone: "Telefon",
  street: "Straße",
  postalCode: "Postleitzahl",
  city: "Ort",
  country: "Land",
  area: "Sachgebiet",
  category: "Kategorie",
  description: "Sachverhalt",
  client: "Mandant",
  case: "Akte",
  responsible: "Zuständig",
  status: "Status",
  conflictStatus: "Konfliktprüfung",
  dueOn: "Fällig am",
  dueTime: "Uhrzeit",
  reminderOn: "Erinnerung",
  deadlineType: "Fristart",
  legalBasis: "Grundlage",
  calculation: "Berechnung",
  verified: "Geprüft",
  closed: "Abgeschlossen",
  closingNote: "Vermerk zum Abschluss",
  openedOn: "Angelegt am",
  closedOn: "Abgeschlossen am",
  endedOn: "Mandat beendet am",
  privacyNoticeOn: "Datenschutzhinweise erhalten am",
  emailConsentOn: "Einwilligung E-Mail-Kommunikation am",
  portal: "Im Mandantenportal",
  file: "Datei",
  shared: "Für den Mandanten freigegeben",
  contacts: "Kontakte",
  opponents: "Gegenseiten",
  parties: "Beteiligte",
  communications: "Kommunikation",
  notes: "Notizen",
} as const
export type VersionField = keyof typeof versionFieldLabels
export const versionFields = Object.keys(versionFieldLabels) as [VersionField, ...VersionField[]]

/** Readable text as it was at the time, so it stays true when names change. */
export type VersionValues = Partial<Record<VersionField, string>>

export const VERSION_PAGE_SIZE = 50
export const versionQuerySchema = z.object({
  entity: z.enum(versionedEntities).optional(),
  entityId: z.string().optional(),
  action: z.enum(versionActions).optional(),
  /** Only versions older than the one with this id. */
  before: z.coerce.number().int().positive().optional(),
})
export type VersionQuery = z.infer<typeof versionQuerySchema>

export const versionSchema = z.object({
  id: z.number(),
  entity: z.enum(versionedEntities),
  entityId: z.string(),
  /** Counts up for each record. */
  number: z.number(),
  title: z.string(),
  action: z.enum(versionActions),
  userName: z.string(),
  /** Milliseconds. */
  createdAt: z.number(),
  /** The record itself no longer exists. */
  isDeleted: z.boolean(),
  /** Only what changed; null is empty. */
  changes: z.array(
    z.object({
      field: z.enum(versionFields),
      before: z.string().nullable(),
      after: z.string().nullable(),
    })
  ),
})
export type Version = z.infer<typeof versionSchema>
export const versionListSchema = z.object({
  versions: z.array(versionSchema),
  hasMore: z.boolean(),
})

export const versionErrorSchema = z.object({ code: z.enum(["UNAUTHORIZED", "FORBIDDEN"]) })
export type VersionErrorCode = z.infer<typeof versionErrorSchema>["code"]
