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
import { DocumentError, documentHttpStatus } from "@/features/documents/lib/document-error"
import {
  documentErrorSchema,
  fileContentSchema,
  MAX_FILE_BYTES,
} from "@/features/documents/types/document"
import { intakeDataSchema } from "@/features/intake/types/intake"
import { clientErrorSchema, dataExportSchema } from "@/features/clients/types/client"
import {
  acceptPortalInvitation,
  exportPortalClient,
  getPortal,
  markPortalRead,
  readPortalDocument,
  sendPortalMessage,
  submitPortalIntake,
  uploadPortalDocument,
} from "@/features/portal/lib/portal-service"
import {
  portalAcceptSchema,
  portalMessageSchema,
  portalReadSchema,
  portalSchema,
  portalUploadSchema,
} from "@/features/portal/types/portal"

/** Codes of both kinds: refused files, and clients that are not their own. */
const uploadErrorSchema = z.union([clientErrorSchema, documentErrorSchema])
const uploadErrors = {
  400: uploadErrorSchema,
  401: uploadErrorSchema,
  404: uploadErrorSchema,
  413: uploadErrorSchema,
  500: uploadErrorSchema,
}
const clientParams = z.object({ clientId: z.string() })
const detail = (summary: string) => ({ summary, tags: ["Client portal"] })

/** What clients themselves see and do, limited to their own records. */
export const createPortalApi = (resolveDeps: () => ClientApiDeps) =>
  new Elysia({ name: "portal", prefix: "/portal" })
    .onError(({ error, status }) => {
      if (error instanceof ClientError) {
        return status(clientHttpStatus[error.code], { code: error.code })
      }
      if (error instanceof DocumentError) {
        return status(documentHttpStatus[error.code], { code: error.code })
      }
    })
    .onParse(({ request }) => {
      // Refused before it is read into memory; the form around the file is small.
      if (Number(request.headers.get("content-length")) > MAX_FILE_BYTES + 100_000) {
        throw new DocumentError("FILE_TOO_LARGE")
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
    .post(
      "/:clientId/messages/read",
      async ({ context, portalUser, params, body }) =>
        done(markPortalRead(context.db, portalUser, params.clientId, body.ids)),
      {
        params: clientParams,
        body: portalReadSchema,
        response: { ...clientErrors, 200: okSchema },
        detail: detail("Mark entries as read"),
      }
    )
    .post(
      "/:clientId/intake",
      async ({ context, portalUser, params, body }) =>
        done(submitPortalIntake(context, portalUser, params.clientId, body)),
      {
        params: clientParams,
        body: intakeDataSchema,
        response: { ...clientErrors, 200: okSchema },
        detail: detail("Submit the intake the Kanzlei has asked for"),
      }
    )
    .post(
      "/:clientId/documents",
      async ({ context, portalUser, params, body }) =>
        uploadPortalDocument(context, portalUser, params.clientId, body),
      {
        params: clientParams,
        body: portalUploadSchema,
        response: { ...uploadErrors, 200: z.object({ id: z.string() }) },
        detail: detail("Upload a file for the Kanzlei"),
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
