import { Elysia } from "elysia"
import { z } from "zod"
import { getAuth, type Auth } from "@/features/auth/lib/auth"
import { CaseError, caseHttpStatus } from "@/features/cases/lib/case-error"
import {
  addNote,
  changeCaseStatus,
  createCase,
  deleteNote,
  deleteParty,
  getCase,
  getCaseSummary,
  listCases,
  saveParty,
  updateCase,
} from "@/features/cases/lib/case-service"
import {
  caseDetailSchema,
  caseErrorSchema,
  caseInputSchema,
  caseListSchema,
  caseQuerySchema,
  caseStatusSchema,
  caseSummarySchema,
  createCaseSchema,
  noteInputSchema,
  partyInputSchema,
} from "@/features/cases/types/case"
import { findStaff } from "@/features/clients/lib/client-access"
import { getDb, type Database } from "@/lib/db"

const errors = {
  400: caseErrorSchema,
  401: caseErrorSchema,
  403: caseErrorSchema,
  404: caseErrorSchema,
  409: caseErrorSchema,
  500: caseErrorSchema,
}
const idParams = z.object({ id: z.string() })
const partyParams = z.object({ id: z.string(), partyId: z.string() })
const noteParams = z.object({ id: z.string(), noteId: z.string() })
const okSchema = z.object({ ok: z.literal(true) })
const ok = { ...errors, 200: okSchema }
const detail = (summary: string) => ({ summary, tags: ["Cases"] })

async function done(work: Promise<unknown>) {
  await work
  return { ok: true as const }
}

/** Cases with parties, notes and history, for all members of the Kanzlei. */
export const createCaseApi = (resolveDeps: () => { auth: Auth; db: Database }) =>
  new Elysia({ name: "cases", prefix: "/cases" })
    .onError(({ error, status }) => {
      if (error instanceof CaseError) {
        return status(caseHttpStatus[error.code], { code: error.code })
      }
    })
    .resolve(async ({ request: { headers } }) => {
      const { auth, db } = resolveDeps()
      const session = await auth.api.getSession({ headers })
      if (!session) throw new CaseError("UNAUTHORIZED")
      const staff = await findStaff(db, session.user.id, session.session.activeOrganizationId)
      if (!staff) throw new CaseError("FORBIDDEN")
      return { db, staff }
    })
    .get("/", async ({ db, staff, query }) => listCases(db, staff, query), {
      query: caseQuerySchema,
      response: { ...errors, 200: caseListSchema },
      detail: detail("Search cases by file number, title, client and parties"),
    })
    .post("/", async ({ db, staff, body }) => createCase(db, staff, body), {
      body: createCaseSchema,
      response: { ...errors, 200: idParams },
      detail: detail("Open a case with the next file number"),
    })
    .get("/summary", async ({ db, staff }) => getCaseSummary(db, staff), {
      response: { ...errors, 200: caseSummarySchema },
      detail: detail("Read the number of running cases and the latest ones"),
    })
    .get("/:id", async ({ db, staff, params }) => getCase(db, staff, params.id), {
      params: idParams,
      response: { ...errors, 200: caseDetailSchema },
      detail: detail("Read a case with parties, notes and history"),
    })
    .patch(
      "/:id",
      async ({ db, staff, params, body }) => done(updateCase(db, staff, params.id, body)),
      { params: idParams, body: caseInputSchema, response: ok, detail: detail("Change a case") }
    )
    .post(
      "/:id/status",
      async ({ db, staff, params, body }) => done(changeCaseStatus(db, staff, params.id, body)),
      {
        params: idParams,
        body: caseStatusSchema,
        response: ok,
        detail: detail("Suspend, close or resume a case"),
      }
    )
    .post(
      "/:id/parties",
      async ({ db, staff, params, body }) => done(saveParty(db, staff, params.id, body)),
      {
        params: idParams,
        body: partyInputSchema,
        response: ok,
        detail: detail("Add a party; opponents trigger a conflict check"),
      }
    )
    .patch(
      "/:id/parties/:partyId",
      async ({ db, staff, params, body }) =>
        done(saveParty(db, staff, params.id, body, params.partyId)),
      {
        params: partyParams,
        body: partyInputSchema,
        response: ok,
        detail: detail("Change a party"),
      }
    )
    .delete(
      "/:id/parties/:partyId",
      async ({ db, staff, params }) => done(deleteParty(db, staff, params.id, params.partyId)),
      { params: partyParams, response: ok, detail: detail("Remove a party") }
    )
    .post(
      "/:id/notes",
      async ({ db, staff, params, body }) => done(addNote(db, staff, params.id, body)),
      { params: idParams, body: noteInputSchema, response: ok, detail: detail("Add a note") }
    )
    .delete(
      "/:id/notes/:noteId",
      async ({ db, staff, params }) => done(deleteNote(db, staff, params.id, params.noteId)),
      {
        params: noteParams,
        response: ok,
        detail: detail("Delete a note (its author, owners and admins)"),
      }
    )

export const caseApi = createCaseApi(() => ({ auth: getAuth(), db: getDb() }))
