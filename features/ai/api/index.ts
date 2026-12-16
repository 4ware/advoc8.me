import { Elysia } from "elysia"
import { z } from "zod"
import { AiError, aiHttpStatus } from "@/features/ai/lib/ai-error"
import {
  acceptSuggestion,
  analyzeDocument,
  dismissSuggestion,
  draftText,
  getAnalysis,
  getSettings,
  listOpenSuggestions,
  saveSettings,
} from "@/features/ai/lib/ai-service"
import { getAssistant, type Assistant } from "@/features/ai/lib/assistant"
import {
  aiErrorSchema,
  aiSettingsInputSchema,
  aiSettingsSchema,
  documentAnalysisSchema,
  draftInputSchema,
  draftSchema,
  suggestionListSchema,
} from "@/features/ai/types/ai"
import { getAuth, type Auth } from "@/features/auth/lib/auth"
import { findStaff } from "@/features/clients/lib/client-access"
import { DocumentError, documentHttpStatus } from "@/features/documents/lib/document-error"
import { TaskError, taskHttpStatus } from "@/features/tasks/lib/task-error"
import { taskInputSchema } from "@/features/tasks/types/task"
import { getDb, type Database } from "@/lib/db"

const errors = {
  400: aiErrorSchema,
  401: aiErrorSchema,
  403: aiErrorSchema,
  404: aiErrorSchema,
  409: aiErrorSchema,
  429: aiErrorSchema,
  500: aiErrorSchema,
  503: aiErrorSchema,
}
const idParams = z.object({ id: z.string() })
const okSchema = z.object({ ok: z.literal(true) })
const ok = { ...errors, 200: okSchema }
const detail = (summary: string) => ({ summary, tags: ["AI"] })

async function done(work: Promise<unknown>) {
  await work
  return { ok: true as const }
}

type AiApiDeps = { auth: Auth; db: Database; assistant: Assistant | null }

/** Suggestions by AI, for all members of the Kanzlei once it has switched AI on. */
export const createAiApi = (resolveDeps: () => AiApiDeps) =>
  new Elysia({ name: "ai", prefix: "/ai" })
    .onError(({ error, status }) => {
      if (error instanceof AiError) return status(aiHttpStatus[error.code], { code: error.code })
      if (error instanceof TaskError) {
        return status(taskHttpStatus[error.code], { code: error.code })
      }
      if (error instanceof DocumentError) {
        const isGone = documentHttpStatus[error.code] === 404
        return isGone
          ? status(404, { code: "NOT_FOUND" as const })
          : status(400, { code: "INVALID_REFERENCE" as const })
      }
    })
    .resolve(async ({ request: { headers } }) => {
      const { auth, db, assistant } = resolveDeps()
      const session = await auth.api.getSession({ headers })
      if (!session) throw new AiError("UNAUTHORIZED")
      const staff = await findStaff(db, session.user.id, session.session.activeOrganizationId)
      if (!staff) throw new AiError("FORBIDDEN")
      return { db, staff, context: { db, assistant } }
    })
    .get("/settings", async ({ context, staff }) => getSettings(context, staff), {
      response: { ...errors, 200: aiSettingsSchema },
      detail: detail("Whether AI is switched on, and what it does by itself"),
    })
    .put("/settings", async ({ db, staff, body }) => done(saveSettings(db, staff, body)), {
      body: aiSettingsInputSchema,
      response: ok,
      detail: detail("Switch AI on or off (owners and admins)"),
    })
    .get("/documents/:id", async ({ db, staff, params }) => getAnalysis(db, staff, params.id), {
      params: idParams,
      response: { ...errors, 200: documentAnalysisSchema },
      detail: detail("Summary, category and suggested dates of a document"),
    })
    .post(
      "/documents/:id/analyze",
      async ({ context, staff, params }) => done(analyzeDocument(context, staff, params.id)),
      {
        params: idParams,
        response: ok,
        detail: detail("Evaluate the current version of a document"),
      }
    )
    .get("/suggestions", async ({ db, staff }) => listOpenSuggestions(db, staff), {
      response: { ...errors, 200: suggestionListSchema },
      detail: detail("Suggested deadlines and appointments nobody has decided on yet"),
    })
    .post(
      "/suggestions/:id/accept",
      async ({ db, staff, params, body }) => acceptSuggestion(db, staff, params.id, body),
      {
        params: idParams,
        body: taskInputSchema,
        response: { ...errors, 200: idParams },
        detail: detail("Enter a checked suggestion as a deadline or appointment"),
      }
    )
    .post(
      "/suggestions/:id/dismiss",
      async ({ db, staff, params }) => done(dismissSuggestion(db, staff, params.id)),
      { params: idParams, response: ok, detail: detail("Dismiss a suggestion") }
    )
    .post("/draft", async ({ context, staff, body }) => draftText(context, staff, body), {
      body: draftInputSchema,
      response: { ...errors, 200: draftSchema },
      detail: detail("Write or revise a text for a document"),
    })

export const aiApi = createAiApi(() => ({
  auth: getAuth(),
  db: getDb(),
  assistant: getAssistant(),
}))
