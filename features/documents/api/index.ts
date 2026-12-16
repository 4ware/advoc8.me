import { Elysia } from "elysia"
import { z } from "zod"
import { resolveClientApiDeps, type ClientApiDeps } from "@/features/clients/api"
import { findStaff } from "@/features/clients/lib/client-access"
import { DocumentError, documentHttpStatus } from "@/features/documents/lib/document-error"
import {
  deleteDocument,
  generateDocument,
  generateVersion,
  getDocument,
  getText,
  linkDocument,
  listDocuments,
  readFile,
  restoreVersion,
  saveText,
  shareDocument,
  unshareDocument,
  updateDocument,
  uploadDocument,
  uploadVersion,
} from "@/features/documents/lib/document-service"
import {
  createTemplate,
  deleteTemplate,
  fillText,
  listTemplates,
  updateTemplate,
} from "@/features/documents/lib/template-service"
import {
  documentDetailSchema,
  documentErrorSchema,
  documentInputSchema,
  documentListSchema,
  documentQuerySchema,
  fileContentSchema,
  filledSchema,
  fillSchema,
  generateSchema,
  generateVersionSchema,
  linkSchema,
  MAX_FILE_BYTES,
  recognizedTextSchema,
  savedSchema,
  shareSchema,
  templateInputSchema,
  templateListSchema,
  uploadSchema,
  uploadVersionSchema,
} from "@/features/documents/types/document"

type DocumentApiDeps = Pick<ClientApiDeps, "auth" | "db" | "baseURL">

const errors = {
  400: documentErrorSchema,
  401: documentErrorSchema,
  403: documentErrorSchema,
  404: documentErrorSchema,
  409: documentErrorSchema,
  413: documentErrorSchema,
  500: documentErrorSchema,
}
const idParams = z.object({ id: z.string() })
const versionParams = z.object({ id: z.string(), version: z.coerce.number().int().min(1) })
const okSchema = z.object({ ok: z.literal(true) })
const ok = { ...errors, 200: okSchema }
const detail = (summary: string) => ({ summary, tags: ["Documents"] })

async function done(work: Promise<unknown>) {
  await work
  return { ok: true as const }
}

/** Session, Kanzlei and errors, the same for documents and templates. */
const createBase = <const Prefix extends string>(
  name: string,
  prefix: Prefix,
  resolveDeps: () => DocumentApiDeps
) =>
  new Elysia({ name, prefix })
    .onError(({ error, status }) => {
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
      const { auth, db, baseURL } = resolveDeps()
      const session = await auth.api.getSession({ headers })
      if (!session) throw new DocumentError("UNAUTHORIZED")
      const staff = await findStaff(db, session.user.id, session.session.activeOrganizationId)
      if (!staff) throw new DocumentError("FORBIDDEN")
      return { db, baseURL, staff }
    })

/** Documents with their versions, for all members of the Kanzlei. */
export const createDocumentApi = (resolveDeps: () => DocumentApiDeps) =>
  createBase("documents", "/documents", resolveDeps)
    .get("/", async ({ db, staff, query }) => listDocuments(db, staff, query), {
      query: documentQuerySchema,
      response: { ...errors, 200: documentListSchema },
      detail: detail("Search documents by title, client and content"),
    })
    .post("/", async ({ db, staff, body }) => uploadDocument(db, staff, body), {
      body: uploadSchema,
      response: { ...errors, 200: savedSchema },
      detail: detail("Upload a file as a new document"),
    })
    .post("/generate", async ({ db, staff, body }) => generateDocument(db, staff, body), {
      body: generateSchema,
      response: { ...errors, 200: savedSchema },
      detail: detail("Create a Word or PDF document from a text"),
    })
    .get("/:id", async ({ db, staff, params }) => getDocument(db, staff, params.id), {
      params: idParams,
      response: { ...errors, 200: documentDetailSchema },
      detail: detail("Read a document with its versions"),
    })
    .patch(
      "/:id",
      async ({ db, staff, params, body }) => done(updateDocument(db, staff, params.id, body)),
      {
        params: idParams,
        body: documentInputSchema,
        response: ok,
        detail: detail("Change title, category or client"),
      }
    )
    .put(
      "/:id/case",
      async ({ db, staff, params, body }) =>
        done(linkDocument(db, staff, params.id, body.caseId)),
      {
        params: idParams,
        body: linkSchema,
        response: ok,
        detail: detail("Put a document into a case or take it out"),
      }
    )
    .delete("/:id", async ({ db, staff, params }) => done(deleteDocument(db, staff, params.id)), {
      params: idParams,
      response: ok,
      detail: detail("Delete a document with all versions (owners and admins)"),
    })
    .post(
      "/:id/versions",
      async ({ db, staff, params, body }) => uploadVersion(db, staff, params.id, body),
      {
        params: idParams,
        body: uploadVersionSchema,
        response: { ...errors, 200: savedSchema },
        detail: detail("Upload a new version"),
      }
    )
    .post(
      "/:id/versions/generate",
      async ({ db, staff, params, body }) => generateVersion(db, staff, params.id, body),
      {
        params: idParams,
        body: generateVersionSchema,
        response: { ...errors, 200: savedSchema },
        detail: detail("Create a new version from a text"),
      }
    )
    .post(
      "/:id/versions/:version/restore",
      async ({ db, staff, params }) => restoreVersion(db, staff, params.id, params.version),
      {
        params: versionParams,
        response: { ...errors, 200: savedSchema },
        detail: detail("Make an old version the current one again"),
      }
    )
    .get(
      "/:id/versions/:version/text",
      async ({ db, staff, params }) => getText(db, staff, params.id, params.version),
      {
        params: versionParams,
        response: { ...errors, 200: recognizedTextSchema },
        detail: detail("The text of a version, as the search knows it"),
      }
    )
    .put(
      "/:id/versions/:version/text",
      async ({ db, staff, params, body }) =>
        done(saveText(db, staff, params.id, params.version, body.text)),
      {
        params: versionParams,
        body: recognizedTextSchema,
        response: ok,
        detail: detail("Save the text read from a file, for the search"),
      }
    )
    .get(
      "/:id/versions/:version/file",
      async ({ db, staff, params, set }) => {
        // Never under its own type, so no browser opens it as a page of ours.
        set.headers["content-type"] = "application/octet-stream"
        set.headers["cache-control"] = "no-store"
        return readFile(db, staff, params.id, params.version)
      },
      {
        params: versionParams,
        response: { ...errors, 200: fileContentSchema },
        detail: detail("Download a version"),
      }
    )
    .post(
      "/:id/share",
      async ({ db, baseURL, staff, params, body }) =>
        done(shareDocument({ db, baseURL }, staff, params.id, body)),
      {
        params: idParams,
        body: shareSchema,
        response: ok,
        detail: detail("Share a version with the client through the portal"),
      }
    )
    .delete(
      "/:id/share",
      async ({ db, staff, params }) => done(unshareDocument(db, staff, params.id)),
      { params: idParams, response: ok, detail: detail("Stop sharing a document") }
    )

/** Texts with placeholders that new documents start from. */
export const createTemplateApi = (resolveDeps: () => DocumentApiDeps) =>
  createBase("document-templates", "/document-templates", resolveDeps)
    .get("/", async ({ db, staff }) => listTemplates(db, staff), {
      response: { ...errors, 200: templateListSchema },
      detail: detail("List the templates"),
    })
    .post("/", async ({ db, staff, body }) => createTemplate(db, staff, body), {
      body: templateInputSchema,
      response: { ...errors, 200: idParams },
      detail: detail("Add a template"),
    })
    .post("/fill", async ({ db, staff, body }) => fillText(db, staff, body), {
      body: fillSchema,
      response: { ...errors, 200: filledSchema },
      detail: detail("Replace the placeholders in a text"),
    })
    .patch(
      "/:id",
      async ({ db, staff, params, body }) => done(updateTemplate(db, staff, params.id, body)),
      {
        params: idParams,
        body: templateInputSchema,
        response: ok,
        detail: detail("Change a template"),
      }
    )
    .delete("/:id", async ({ db, staff, params }) => done(deleteTemplate(db, staff, params.id)), {
      params: idParams,
      response: ok,
      detail: detail("Delete a template"),
    })

export const documentApi = createDocumentApi(resolveClientApiDeps)
export const templateApi = createTemplateApi(resolveClientApiDeps)
