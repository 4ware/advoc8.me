import { z } from "zod"

export const documentCategories = [
  "pleading",
  "correspondence",
  "court",
  "contract",
  "evidence",
  "authority",
  "invoice",
  "other",
] as const
export type DocumentCategory = (typeof documentCategories)[number]
export const documentCategoryLabels: Record<DocumentCategory, string> = {
  pleading: "Schriftsatz",
  correspondence: "Schriftverkehr",
  court: "Gericht und Behörde",
  contract: "Vertrag",
  evidence: "Beweismittel",
  authority: "Vollmacht",
  invoice: "Rechnung",
  other: "Sonstiges",
}

/** What can be uploaded. Nothing a browser would run as a page. */
export const fileTypes = {
  "application/pdf": "PDF",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "Word",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "Excel",
  "application/vnd.oasis.opendocument.text": "OpenDocument",
  "image/jpeg": "Bild",
  "image/png": "Bild",
  "text/plain": "Text",
} as const
export type FileType = keyof typeof fileTypes
export const fileTypeNames = Object.keys(fileTypes) as [FileType, ...FileType[]]
export const acceptedFiles = ".pdf,.docx,.xlsx,.odt,.jpg,.jpeg,.png,.txt"

export const MAX_FILE_BYTES = 25 * 1024 * 1024
/** Roughly 200 pages; Postgres can't index much longer texts. */
export const MAX_TEXT_LENGTH = 400_000

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Bitte höchstens ${max} Zeichen eingeben.` })
const title = text(200).min(1, { error: "Bitte geben Sie eine Bezeichnung ein." })
const content = text(50_000).min(1, { error: "Bitte geben Sie einen Text ein." })
const category = z.enum(documentCategories)

/** Checked by its shape: `File` isn't the same class everywhere. */
const file = z
  .custom<File>((value) => value instanceof Object && "arrayBuffer" in value && "size" in value)
  .meta({ type: "string", format: "binary" })
/** The file itself, sent as `application/octet-stream`. */
export const fileContentSchema = z
  .custom<ArrayBuffer>()
  .meta({ type: "string", format: "binary" })

export const documentInputSchema = z.object({
  title,
  category,
  /** Empty for the Kanzlei's own documents. */
  clientId: z.string(),
  /** A case of that client, or empty. */
  caseId: z.string(),
})
export type DocumentInput = z.infer<typeof documentInputSchema>

/** Puts a document into a case, or takes it out with an empty id. */
export const linkSchema = z.object({ caseId: z.string() })

export const uploadSchema = documentInputSchema.extend({ file })
export type UploadValues = z.infer<typeof uploadSchema>

export const uploadVersionSchema = z.object({ file, note: text(500) })
export type UploadVersionValues = z.infer<typeof uploadVersionSchema>

/** The answer to everything that adds a version. */
export const savedSchema = z.object({
  id: z.string(),
  version: z.number(),
  fileType: z.enum(fileTypeNames),
})

export const generatedFormats = ["docx", "pdf"] as const
export type GeneratedFormat = (typeof generatedFormats)[number]
export const generatedFormatLabels: Record<GeneratedFormat, string> = {
  docx: "Word (DOCX)",
  pdf: "PDF",
}

export const generateSchema = documentInputSchema.extend({
  content,
  format: z.enum(generatedFormats),
})
export type GenerateValues = z.infer<typeof generateSchema>

export const generateVersionSchema = z.object({
  content,
  format: z.enum(generatedFormats),
  note: text(500),
})
export type GenerateVersionValues = z.infer<typeof generateVersionSchema>

export const shareSchema = z.object({
  /** The client sees exactly this version, also after newer ones were added. */
  version: z.number().int().min(1),
  notify: z.boolean(),
})
export type ShareValues = z.infer<typeof shareSchema>

/**
 * `pending` until the text was read, `partial` if it was too long to keep all of
 * it, `empty` if there was none.
 */
export const textStatuses = ["pending", "done", "partial", "empty"] as const
export const recognizedTextSchema = z.object({ text: z.string().max(20_000_000) })

export const documentQuerySchema = z.object({
  search: z.string().max(200).optional(),
  clientId: z.string().optional(),
  caseId: z.string().optional(),
  /** Documents that could be added to this case. */
  availableFor: z.string().optional(),
  category: category.optional(),
})
export type DocumentQuery = z.infer<typeof documentQuerySchema>
export const DOCUMENT_LIST_LIMIT = 100

// Answers of the API. Points in time are milliseconds.

const fileFields = {
  fileName: z.string(),
  fileType: z.enum(fileTypeNames),
  size: z.number(),
  textStatus: z.enum(textStatuses),
}

export const documentItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  category,
  clientId: z.string(),
  clientName: z.string().nullable(),
  caseId: z.string(),
  caseReference: z.string().nullable(),
  currentVersion: z.number(),
  sharedVersion: z.number().nullable(),
  /** Uploaded by the client in the portal. */
  fromClient: z.boolean(),
  /** ... and not opened by anyone in the Kanzlei yet. */
  isNew: z.boolean(),
  updatedAt: z.number(),
  updatedBy: z.string(),
  ...fileFields,
  /** Where the search found something. */
  snippet: z.string().nullable(),
})
export type DocumentItem = z.infer<typeof documentItemSchema>

export const documentListSchema = z.object({
  documents: z.array(documentItemSchema),
  total: z.number(),
  /** Documents of the Kanzlei whose text was never read, so a search misses them. */
  unread: z.array(
    z.object({ id: z.string(), version: z.number(), fileType: z.enum(fileTypeNames) })
  ),
})

export const documentVersionSchema = z.object({
  number: z.number(),
  ...fileFields,
  note: z.string(),
  createdBy: z.string(),
  createdAt: z.number(),
})
export type DocumentVersion = z.infer<typeof documentVersionSchema>

export const documentDetailSchema = z.object({
  id: z.string(),
  ...documentInputSchema.shape,
  clientName: z.string().nullable(),
  caseReference: z.string().nullable(),
  currentVersion: z.number(),
  sharedVersion: z.number().nullable(),
  sharedAt: z.number().nullable(),
  sharedBy: z.string(),
  fromClient: z.boolean(),
  canDelete: z.boolean(),
  versions: z.array(documentVersionSchema),
  /** The text of the current version if it was written here. */
  source: z.object({ content: z.string(), format: z.enum(generatedFormats) }).nullable(),
})
export type DocumentDetail = z.infer<typeof documentDetailSchema>

export const sharedDocumentSchema = z.object({
  id: z.string(),
  title: z.string(),
  fileName: z.string(),
  fileType: z.enum(fileTypeNames),
  size: z.number(),
  sharedAt: z.number(),
  /** The client has uploaded it, instead of the Kanzlei. */
  fromClient: z.boolean(),
})
export type SharedDocument = z.infer<typeof sharedDocumentSchema>

export const templateInputSchema = z.object({ title, category, content })
export type TemplateInput = z.infer<typeof templateInputSchema>
export const templateSchema = templateInputSchema.extend({
  id: z.string(),
  updatedBy: z.string(),
  updatedAt: z.number(),
})
export type Template = z.infer<typeof templateSchema>
export const templateListSchema = z.array(templateSchema)

export const fillSchema = z.object({ content, clientId: z.string(), caseId: z.string() })
export const filledSchema = z.object({ content: z.string() })

export const documentErrorCodes = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "INVALID_REFERENCE",
  "UNSUPPORTED_FILE",
  "FILE_TOO_LARGE",
  "PLACEHOLDERS_LEFT",
  "NO_CLIENT",
  "IS_INVOICE",
  "FAILED",
] as const
export type DocumentErrorCode = (typeof documentErrorCodes)[number]
export const documentErrorSchema = z.object({ code: z.enum(documentErrorCodes) })
