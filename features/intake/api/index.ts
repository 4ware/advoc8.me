import { Elysia } from "elysia"
import { z } from "zod"
import {
  clientErrors,
  done,
  okSchema,
  resolveClientApiDeps,
  type ClientApiDeps,
} from "@/features/clients/api"
import { findStaff } from "@/features/clients/lib/client-access"
import { ClientError, clientHttpStatus } from "@/features/clients/lib/client-error"
import {
  acceptIntake,
  listIntakes,
  requestIntake,
  returnIntake,
  withdrawIntake,
} from "@/features/intake/lib/intake-service"
import {
  intakeAcceptedSchema,
  intakeAcceptSchema,
  intakeListSchema,
  intakeNoteSchema,
  intakeReturnSchema,
} from "@/features/intake/types/intake"

const params = z.object({ clientId: z.string() })
const ok = { ...clientErrors, 200: okSchema }
const detail = (summary: string) => ({ summary, tags: ["Client intake"] })

/** The Kanzlei's side of the intake; clients fill it in through the portal's routes. */
export const createIntakeApi = (
  resolveDeps: () => Pick<ClientApiDeps, "auth" | "db" | "baseURL">
) =>
  new Elysia({ name: "intake", prefix: "/intake" })
    .onError(({ error, status }) => {
      if (error instanceof ClientError) {
        return status(clientHttpStatus[error.code], { code: error.code })
      }
    })
    .resolve(async ({ request: { headers } }) => {
      const { auth, db, baseURL } = resolveDeps()
      const session = await auth.api.getSession({ headers })
      if (!session) throw new ClientError("UNAUTHORIZED")
      const staff = await findStaff(db, session.user.id, session.session.activeOrganizationId)
      if (!staff) throw new ClientError("FORBIDDEN")
      return { context: { db, baseURL }, staff }
    })
    .get(
      "/:clientId",
      async ({ context, staff, params }) => listIntakes(context.db, staff, params.clientId),
      {
        params,
        response: { ...clientErrors, 200: intakeListSchema },
        detail: detail("List a client's intakes, newest first"),
      }
    )
    .post(
      "/:clientId",
      async ({ context, staff, params, body }) =>
        done(requestIntake(context, staff, params.clientId, body.note)),
      {
        params,
        body: intakeNoteSchema,
        response: ok,
        detail: detail("Ask the client to fill in the intake"),
      }
    )
    .delete(
      "/:clientId",
      async ({ context, staff, params }) =>
        done(withdrawIntake(context.db, staff, params.clientId)),
      { params, response: ok, detail: detail("Withdraw an intake that is not filled in yet") }
    )
    .post(
      "/:clientId/return",
      async ({ context, staff, params, body }) =>
        done(returnIntake(context, staff, params.clientId, body.note)),
      {
        params,
        body: intakeReturnSchema,
        response: ok,
        detail: detail("Ask the client to correct the intake"),
      }
    )
    .post(
      "/:clientId/accept",
      async ({ context, staff, params, body }) =>
        acceptIntake(context.db, staff, params.clientId, body.withCase),
      {
        params,
        body: intakeAcceptSchema,
        response: { ...clientErrors, 200: intakeAcceptedSchema },
        detail: detail("Take the answers over into the client and, if wanted, a new case"),
      }
    )

export const intakeApi = createIntakeApi(resolveClientApiDeps)
