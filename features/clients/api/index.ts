import { Elysia } from "elysia"
import { z } from "zod"
import { getAuth, getAuthEnv, type Auth } from "@/features/auth/lib/auth"
import { findStaff } from "@/features/clients/lib/client-access"
import { ClientError, clientHttpStatus } from "@/features/clients/lib/client-error"
import { exportClient } from "@/features/clients/lib/client-export"
import {
  addCommunication,
  addOpponent,
  deleteCommunication,
  deleteContact,
  deleteOpponent,
  markMessageRead,
  saveContact,
} from "@/features/clients/lib/client-records"
import {
  changeStatus,
  createClient,
  deleteClient,
  getActivity,
  getClient,
  listClients,
  listColleagues,
  updateClient,
} from "@/features/clients/lib/client-service"
import {
  decideConflict,
  runConflictCheck,
  searchConflicts,
} from "@/features/clients/lib/conflict-service"
import {
  activitySchema,
  clientDetailSchema,
  clientErrorSchema,
  clientInputSchema,
  clientListQuerySchema,
  clientListSchema,
  colleaguesSchema,
  communicationInputSchema,
  conflictDecisionSchema,
  conflictMatchesSchema,
  conflictSearchSchema,
  contactInputSchema,
  createClientSchema,
  dataExportSchema,
  opponentInputSchema,
  portalInviteSchema,
  portalNewsSchema,
  statusInputSchema,
} from "@/features/clients/types/client"
import { listPortalNews } from "@/features/portal/lib/portal-news"
import { notifyPortalUsers } from "@/features/portal/lib/portal-notices"
import {
  inviteToPortal,
  resendPortalInvitation,
  revokePortalAccess,
} from "@/features/portal/lib/portal-service"
import { getDb, type Database } from "@/lib/db"

export type ClientApiDeps = { auth: Auth; db: Database; secret: string; baseURL: string }

export const clientErrors = {
  400: clientErrorSchema,
  401: clientErrorSchema,
  403: clientErrorSchema,
  404: clientErrorSchema,
  409: clientErrorSchema,
  500: clientErrorSchema,
}
export const okSchema = z.object({ ok: z.literal(true) })

/** Answers once the work is done; errors are handled by `onError`. */
export async function done(work: Promise<unknown>) {
  await work
  return { ok: true as const }
}

const idParams = z.object({ id: z.string() })
const entryParams = z.object({ id: z.string(), entryId: z.string() })
const ok = { ...clientErrors, 200: okSchema }
const detail = (summary: string) => ({ summary, tags: ["Clients"] })

/** The clients of the active Kanzlei, for all of its members. */
export const createClientApi = (resolveDeps: () => ClientApiDeps) =>
  new Elysia({ name: "clients", prefix: "/clients" })
    .onError(({ error, status }) => {
      if (error instanceof ClientError) {
        return status(clientHttpStatus[error.code], { code: error.code })
      }
    })
    .resolve(async ({ request: { headers } }) => {
      const { auth, db, secret, baseURL } = resolveDeps()
      const session = await auth.api.getSession({ headers })
      if (!session) throw new ClientError("UNAUTHORIZED")
      const staff = await findStaff(db, session.user.id, session.session.activeOrganizationId)
      if (!staff) throw new ClientError("FORBIDDEN")
      return { db, staff, portal: { db, secret, baseURL } }
    })
    .get("/", async ({ db, staff, query }) => listClients(db, staff, query), {
      query: clientListQuerySchema,
      response: { ...clientErrors, 200: clientListSchema },
      detail: detail("Search the clients"),
    })
    .post("/", async ({ db, staff, body }) => createClient(db, staff, body), {
      body: createClientSchema,
      response: { ...clientErrors, 200: idParams },
      detail: detail("Create a client and check for conflicts"),
    })
    .get("/colleagues", async ({ db, staff }) => listColleagues(db, staff), {
      response: { ...clientErrors, 200: colleaguesSchema },
      detail: detail("List who can be responsible for a client"),
    })
    .post(
      "/conflicts/search",
      async ({ db, staff, body }) => searchConflicts(db, staff.organizationId, body),
      {
        body: conflictSearchSchema,
        response: { ...clientErrors, 200: conflictMatchesSchema },
        detail: detail("Look for conflicts of interest without saving anything"),
      }
    )
    .get("/portal-news", async ({ db, staff }) => listPortalNews(db, staff), {
      response: { ...clientErrors, 200: portalNewsSchema },
      detail: detail("List what is new from the client portal"),
    })
    .get("/:id", async ({ db, staff, params }) => getClient(db, staff, params.id), {
      params: idParams,
      response: { ...clientErrors, 200: clientDetailSchema },
      detail: detail("Read a client with all records"),
    })
    .patch(
      "/:id",
      async ({ db, staff, params, body }) => done(updateClient(db, staff, params.id, body)),
      {
        params: idParams,
        body: clientInputSchema,
        response: ok,
        detail: detail("Change a client's master data"),
      }
    )
    .delete(
      "/:id",
      async ({ db, staff, params }) => done(deleteClient(db, staff, params.id)),
      {
        params: idParams,
        response: ok,
        detail: detail("Delete a client for good, after the retention period"),
      }
    )
    .post(
      "/:id/status",
      async ({ db, staff, params, body }) => done(changeStatus(db, staff, params.id, body)),
      {
        params: idParams,
        body: statusInputSchema,
        response: ok,
        detail: detail("Accept, end or reopen a mandate"),
      }
    )
    .get("/:id/activity", async ({ db, staff, params }) => getActivity(db, staff, params.id), {
      params: idParams,
      response: { ...clientErrors, 200: activitySchema },
      detail: detail("Read who accessed or changed the client"),
    })
    .post("/:id/export", async ({ db, staff, params }) => exportClient(db, staff, params.id), {
      params: idParams,
      response: { ...clientErrors, 200: dataExportSchema },
      detail: detail("Export the client's data (Art. 15 GDPR)"),
    })
    .post(
      "/:id/contacts",
      async ({ db, staff, params, body }) => done(saveContact(db, staff, params.id, body)),
      {
        params: idParams,
        body: contactInputSchema,
        response: ok,
        detail: detail("Add a contact"),
      }
    )
    .patch(
      "/:id/contacts/:entryId",
      async ({ db, staff, params, body }) =>
        done(saveContact(db, staff, params.id, body, params.entryId)),
      {
        params: entryParams,
        body: contactInputSchema,
        response: ok,
        detail: detail("Change a contact"),
      }
    )
    .delete(
      "/:id/contacts/:entryId",
      async ({ db, staff, params }) =>
        done(deleteContact(db, staff, params.id, params.entryId)),
      { params: entryParams, response: ok, detail: detail("Delete a contact") }
    )
    .post(
      "/:id/communications",
      async ({ db, staff, portal, params, body }) => {
        const entry = await addCommunication(db, staff, params.id, body)
        if (entry.visibleToClient) {
          await notifyPortalUsers(portal, staff, params.id, {
            kind: "message",
            noticeId: entry.id,
            tab: "messages",
          })
        }
        return { ok: true as const }
      },
      {
        params: idParams,
        body: communicationInputSchema,
        response: ok,
        detail: detail("Add to the communication history or message the client"),
      }
    )
    .delete(
      "/:id/communications/:entryId",
      async ({ db, staff, params }) =>
        done(deleteCommunication(db, staff, params.id, params.entryId)),
      {
        params: entryParams,
        response: ok,
        detail: detail("Delete from the communication history"),
      }
    )
    .post(
      "/:id/communications/:entryId/read",
      async ({ db, staff, params }) =>
        done(markMessageRead(db, staff, params.id, params.entryId)),
      {
        params: entryParams,
        response: ok,
        detail: detail("Mark a client's message as read"),
      }
    )
    .post(
      "/:id/opponents",
      async ({ db, staff, params, body }) => done(addOpponent(db, staff, params.id, body)),
      {
        params: idParams,
        body: opponentInputSchema,
        response: ok,
        detail: detail("Add an opponent and check for conflicts again"),
      }
    )
    .delete(
      "/:id/opponents/:entryId",
      async ({ db, staff, params }) =>
        done(deleteOpponent(db, staff, params.id, params.entryId)),
      { params: entryParams, response: ok, detail: detail("Remove an opponent") }
    )
    .post(
      "/:id/conflict-check",
      async ({ db, staff, params }) => done(runConflictCheck(db, staff, params.id)),
      { params: idParams, response: ok, detail: detail("Check for conflicts of interest") }
    )
    .post(
      "/:id/conflict-decision",
      async ({ db, staff, params, body }) => done(decideConflict(db, staff, params.id, body)),
      {
        params: idParams,
        body: conflictDecisionSchema,
        response: ok,
        detail: detail("Decide on the latest conflict check"),
      }
    )
    .post(
      "/:id/portal",
      async ({ staff, portal, params, body }) =>
        done(inviteToPortal(portal, staff, params.id, body.email)),
      {
        params: idParams,
        body: portalInviteSchema,
        response: ok,
        detail: detail("Invite someone to the client portal"),
      }
    )
    .post(
      "/:id/portal/:entryId/resend",
      async ({ staff, portal, params }) =>
        done(resendPortalInvitation(portal, staff, params.id, params.entryId)),
      {
        params: entryParams,
        response: ok,
        detail: detail("Send a portal invitation again and extend it"),
      }
    )
    .delete(
      "/:id/portal/:entryId",
      async ({ db, staff, params }) =>
        done(revokePortalAccess(db, staff, params.id, params.entryId)),
      { params: entryParams, response: ok, detail: detail("End someone's portal access") }
    )

export const resolveClientApiDeps = (): ClientApiDeps => {
  const { BETTER_AUTH_SECRET, BETTER_AUTH_URL } = getAuthEnv()
  return { auth: getAuth(), db: getDb(), secret: BETTER_AUTH_SECRET, baseURL: BETTER_AUTH_URL }
}

export const clientApi = createClientApi(resolveClientApiDeps)
