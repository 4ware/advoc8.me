import { z } from "zod"
import { documentCategories } from "@/features/documents/types/document"
import { periodUnits } from "@/features/tasks/lib/deadline-calculator"
import { deadlineTypes, taskErrorCodes } from "@/features/tasks/types/task"

/** Requests of a whole Kanzlei per day, so that a mistake can't get expensive. */
export const DAILY_AI_LIMIT = 300
/** Roughly 60 pages; longer texts are cut and marked as such. */
export const MAX_AI_TEXT_LENGTH = 150_000

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Bitte höchstens ${max} Zeichen eingeben.` })

export const aiSettingsInputSchema = z
  .object({
    enabled: z.boolean(),
    /** The person confirms that the Kanzlei may hand data to the provider. */
    confirmed: z.boolean(),
    /** Evaluate documents as soon as their text was read. */
    autoAnalyze: z.boolean(),
    /** Replace the category "other" by the recognized one. */
    autoCategory: z.boolean(),
  })
  .refine(({ enabled, confirmed }) => !enabled || confirmed, {
    path: ["confirmed"],
    error: "Bitte bestätigen Sie die Voraussetzungen.",
  })
export type AiSettingsInput = z.infer<typeof aiSettingsInputSchema>

export const aiSettingsSchema = z.object({
  /** Whether the server has a key for the provider at all. */
  isConfigured: z.boolean(),
  /** Switched on by the Kanzlei and configured: ready to use. */
  isActive: z.boolean(),
  enabled: z.boolean(),
  autoAnalyze: z.boolean(),
  autoCategory: z.boolean(),
  confirmedBy: z.string(),
  confirmedAt: z.number().nullable(),
  canManage: z.boolean(),
  requestsToday: z.number(),
})
export type AiSettings = z.infer<typeof aiSettingsSchema>

export const suggestionKinds = ["deadline", "appointment"] as const
export const suggestionStatuses = ["open", "accepted", "dismissed"] as const

/** A date found in a document. It counts for nothing until someone enters it. */
export const suggestionSchema = z.object({
  id: z.string(),
  documentId: z.string(),
  documentTitle: z.string(),
  documentVersion: z.number(),
  clientId: z.string(),
  clientName: z.string().nullable(),
  caseId: z.string(),
  kind: z.enum(suggestionKinds),
  title: z.string(),
  deadlineType: z.enum(deadlineTypes),
  legalBasis: z.string(),
  /** Ready date from the document, or calculated; empty if the start is unknown. */
  dueOn: z.string(),
  dueTime: z.string(),
  eventOn: z.string(),
  amount: z.number().nullable(),
  unit: z.enum(periodUnits).nullable(),
  /** The passage it was taken from ... */
  quote: z.string(),
  /** ... and whether it really is in the document. */
  isQuoteFound: z.boolean(),
  status: z.enum(suggestionStatuses),
  taskId: z.string().nullable(),
  decidedBy: z.string(),
})
export type Suggestion = z.infer<typeof suggestionSchema>

export const analysisSchema = z.object({
  version: z.number(),
  title: z.string(),
  category: z.enum(documentCategories),
  summary: z.string(),
  keyPoints: z.array(z.string()),
  /** Only the beginning was evaluated. */
  isPartial: z.boolean(),
  model: z.string(),
  createdBy: z.string(),
  createdAt: z.number(),
})
export type Analysis = z.infer<typeof analysisSchema>

export const documentAnalysisSchema = z.object({
  /** Of the current version; null if there is none yet. */
  analysis: analysisSchema.nullable(),
  /** Of all versions, so that nothing open gets lost. */
  suggestions: z.array(suggestionSchema),
})
export const SUGGESTION_LIST_LIMIT = 50
export const suggestionListSchema = z.object({
  suggestions: z.array(suggestionSchema),
  total: z.number(),
})

export const draftInputSchema = z.object({
  instruction: text(4000).min(1, { error: "Bitte beschreiben Sie, was Sie brauchen." }),
  /** The text so far; empty for a new one. */
  content: z.string().max(50_000),
  clientId: z.string(),
  caseId: z.string(),
  /** Also hand over title, area and facts of the case. */
  includeFacts: z.boolean(),
  /** A document the text refers to, such as a letter to answer, or empty. */
  documentId: z.string(),
})
export type DraftInput = z.infer<typeof draftInputSchema>
export const draftSchema = z.object({ content: z.string() })

export const aiErrorCodes = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "INVALID_REFERENCE",
  "NOT_CONFIGURED",
  "DISABLED",
  "LIMIT_REACHED",
  "TEXT_NOT_READ",
  "NO_TEXT",
  "VERSION_CHANGED",
  "ALREADY_DECIDED",
  "SERVICE_UNAVAILABLE",
  "FAILED",
] as const
export type AiErrorCode = (typeof aiErrorCodes)[number]
export const aiErrorSchema = z.object({
  /** Taking over a suggestion creates a task, with all that can go wrong there. */
  code: z.union([z.enum(aiErrorCodes), z.enum(taskErrorCodes)]),
})
