import { Elysia } from "elysia"
import { z } from "zod"
import {
  clientErrors,
  done,
  okSchema,
  resolveClientApiDeps,
  type ClientApiDeps,
} from "@/features/clients/api"
import { ClientError, clientHttpStatus } from "@/features/clients/lib/client-error"
import { fileContentSchema } from "@/features/documents/types/document"
import { dataExportSchema } from "@/features/clients/types/client"
import {
  acceptPortalInvitation,
  exportPortalClient,
  getPortal,
  readPortalDocument,
  sendPortalMessage,
} from "@/features/portal/lib/portal-service"
import {
  portalAcceptSchema,
  portalMessageSchema,
  portalSchema,
} from "@/features/portal/types/portal"

const clientParams = z.object({ clientId: z.string() })
const detail = (summary: string) => ({ summary, tags: ["Client portal"] })

/** What clients themselves see and do, limited to their own records. */
export const createPortalApi = (resolveDeps: () => ClientApiDeps) =>
  new Elysia({ name: "portal", prefix: "/portal" })
    .onError(({ error, status }) => {
      if (error instanceof ClientError) {
        return status(clientHttpStatus[error.code], { code: error.code })
      }
    })
    .resolve(async ({ request: { headers } }) => {
      const { auth, ...context } = resolveDeps()
      const session = await auth.api.getSession({ headers })
      if (!session) throw new ClientError("UNAUTHORIZED")
      const { id: userId, name, email } = session.user
      return { context, portalUser: { userId, name, email } }
    })
    .get("/", async ({ context, portalUser }) => getPortal(context.db, portalUser), {
      response: { ...clientErrors, 200: portalSchema },
      detail: detail("Read the own data and messages"),
    })
    .post(
      "/accept",
      async ({ context, portalUser, body }) =>
        done(acceptPortalInvitation(context, portalUser, body)),
      {
        body: portalAcceptSchema,
        response: { ...clientErrors, 200: okSchema },
        detail: detail("Accept an invitation to the portal"),
      }
    )
    .post(
      "/:clientId/messages",
      async ({ context, portalUser, params, body }) =>
        done(sendPortalMessage(context, portalUser, params.clientId, body)),
      {
        params: clientParams,
        body: portalMessageSchema,
        response: { ...clientErrors, 200: okSchema },
        detail: detail("Send the Kanzlei a message"),
      }
    )
    .get(
      "/:clientId/documents/:documentId/file",
      async ({ context, portalUser, params, set }) => {
        set.headers["cache-control"] = "no-store"
        set.headers["content-type"] = "application/octet-stream"
        return readPortalDocument(context.db, portalUser, params.clientId, params.documentId)
      },
      {
        params: clientParams.extend({ documentId: z.string() }),
        response: { ...clientErrors, 200: fileContentSchema },
        detail: detail("Download a shared document"),
      }
    )
    .post(
      "/:clientId/export",
      async ({ context, portalUser, params }) =>
        exportPortalClient(context.db, portalUser, params.clientId),
      {
        params: clientParams,
        response: { ...clientErrors, 200: dataExportSchema },
        detail: detail("Export the own data"),
      }
    )

export const portalApi = createPortalApi(resolveClientApiDeps)
