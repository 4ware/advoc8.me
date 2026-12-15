import { beforeEach, describe, expect, spyOn, test } from "bun:test"
import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import { createClientApi } from "@/features/clients/api"
import { emptyClient } from "@/features/clients/types/client"
import { createDocumentApi, createTemplateApi } from "@/features/documents/api"
import { MAX_FILE_BYTES, type DocumentDetail } from "@/features/documents/types/document"
import { createPortalApi } from "@/features/portal/api"
import { createTeamApi } from "@/features/team/api"
import type { Database } from "@/lib/db"
import { clientAuditLog, documentTrash, documentVersion } from "@/lib/db/schema"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"
import { memoryStorage, storedFiles } from "@/tests/storage"

const baseURL = "http://localhost:3000"
const secret = "test-secret-with-at-least-32-characters"
const password = "sicheres-passwort"
const anna = "anna@advoc8.test"

let db: Database
let app: { handle: (request: Request) => Promise<Response> }
let cookie: string

beforeEach(async () => {
  clearSentEmails()
  storedFiles.clear()
  db = await createTestDb()
  const auth = createAuth({ db, secret, baseURL })
  const deps = () => ({ auth, db, secret, baseURL })
  app = new Elysia({ prefix: "/api" })
    .use(createAuthApi(() => auth))
    .use(createTeamApi(deps))
    .use(createClientApi(deps))
    .use(createPortalApi(deps))
    .use(createDocumentApi(deps))
    .use(createTemplateApi(deps))
  cookie = await found("julia@advoc8.test")
})

function send(method: string, path: string, as = cookie, body?: object) {
  return app.handle(
    new Request(`${baseURL}/api${path}`, {
      method,
      headers: {
        origin: baseURL,
        cookie: as,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body && JSON.stringify(body),
    })
  )
}
const cookieOf = (response: Response) =>
  response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ")
const lastEmail = () => sentEmails[sentEmails.length - 1]
const linkIn = (text: string) => new URL(text.match(/http:\/\/localhost:3000\S+/)![0])
const codeOf = async (response: Response) => (await response.json()).code

async function found(email: string, organizationName = "Kanzlei Westend") {
  await send("POST", "/auth/sign-up/email", "", { organizationName, name: "Julia Meyer", email, password })
  return cookieOf(await app.handle(new Request(linkIn(lastEmail().text))))
}

async function joinTeam(email = "lukas@advoc8.test") {
  await send("POST", "/team/invitations", cookie, { email, position: "trainee", isAdmin: false })
  const { searchParams } = linkIn(lastEmail().text)
  await send("POST", "/auth/sign-up/email", "", {
    email,
    name: "Lukas Weber",
    password,
    invitationId: searchParams.get("id"),
    invitationToken: searchParams.get("token"),
  })
  return cookieOf(await send("POST", "/auth/sign-in/email", "", { email, password }))
}

async function joinPortal(clientId: string, email = anna) {
  await send("POST", `/clients/${clientId}/portal`, cookie, { email })
  const { searchParams } = linkIn(lastEmail().text)
  const accessId = searchParams.get("id")
  const token = searchParams.get("token")
  await send("POST", "/auth/sign-up/email", "", {
    email,
    name: "Anna Schmidt",
    password,
    portalAccessId: accessId,
    portalToken: token,
  })
  const portalCookie = cookieOf(await send("POST", "/auth/sign-in/email", "", { email, password }))
  await send("POST", "/portal/accept", portalCookie, { accessId, token })
  return portalCookie
}

const addClient = async (values: object = {}, as = cookie): Promise<string> =>
  (
    await (
      await send("POST", "/clients", as, {
        ...emptyClient,
        salutation: "Frau",
        firstName: "Anna",
        lastName: "Schmidt",
        opponents: [],
        ...values,
      })
    ).json()
  ).id

// `File` and `FormData` are happy-dom's here, which bun's `Request` can't send.
const NativeFile = (await new Response(
  `--x\r\nContent-Disposition: form-data; name="f"; filename="a"\r\n\r\n\r\n--x--`,
  { headers: { "content-type": "multipart/form-data; boundary=x" } }
).formData()).get("f")!.constructor as typeof File
const NativeForm = (await new Response("a=b", {
  headers: { "content-type": "application/x-www-form-urlencoded" },
}).formData()).constructor as typeof FormData

function form(values: Record<string, string>, content: BlobPart = "Inhalt", name = "Notiz.txt") {
  const data = new NativeForm()
  for (const [key, value] of Object.entries(values)) data.append(key, value)
  data.append("file", new NativeFile([content], name) as unknown as Blob, name)
  return data
}
const upload = (values: object = {}, content?: BlobPart, name?: string, as = cookie) =>
  sendForm(
    "/documents",
    form({ title: "Notiz", category: "other", clientId: "", caseId: "", ...values }, content, name),
    as
  )
const sendForm = (path: string, body: FormData, as = cookie) =>
  app.handle(
    new Request(`${baseURL}/api${path}`, {
      method: "POST",
      headers: { origin: baseURL, cookie: as },
      body: body as unknown as BodyInit,
    })
  )
async function add(values: object = {}, content?: BlobPart, name?: string): Promise<string> {
  const response = await upload(values, content, name)
  expect(response.status).toBe(200)
  return (await response.json()).id
}
const read = async (id: string): Promise<DocumentDetail> =>
  (await send("GET", `/documents/${id}`)).json()
const download = async (id: string, version: number) =>
  (await send("GET", `/documents/${id}/versions/${version}/file`)).text()
const find = async (search: string, more = ""): Promise<string[]> =>
  (
    await (await send("GET", `/documents?search=${encodeURIComponent(search)}${more}`)).json()
  ).documents.map(({ title }: { title: string }) => title)
const actionsOf = async (clientId: string) =>
  (await db.select().from(clientAuditLog).where(eq(clientAuditLog.clientId, clientId))).map(
    ({ action }) => action
  )

describe("files", () => {
  test("are stored and come back unchanged, never as a web page", async () => {
    const id = await add({ title: "[Wichtig] Notiz" }, "Grüße <script>", "Größe.TXT")
    const detail = await read(id)
    expect(detail).toMatchObject({ title: "[Wichtig] Notiz", currentVersion: 1, source: null })
    expect(detail.versions[0]).toMatchObject({
      fileName: "Größe.txt",
      fileType: "text/plain",
      textStatus: "pending",
      createdBy: "Julia Meyer",
    })
    const response = await send("GET", `/documents/${id}/versions/1/file`)
    expect(response.headers.get("content-type")).toBe("application/octet-stream")
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(await response.text()).toBe("Grüße <script>")
    expect(await db.$count(documentTrash)).toBe(0)
  })

  test("of other kinds or sizes are refused", async () => {
    expect(await codeOf(await upload({}, "<html>", "Seite.html"))).toBe("UNSUPPORTED_FILE")
    expect(await codeOf(await upload({}, "kein PDF", "Klage.pdf"))).toBe("UNSUPPORTED_FILE")
    const large = new Uint8Array(MAX_FILE_BYTES + 1).fill(65)
    expect(await codeOf(await upload({}, large))).toBe("FILE_TOO_LARGE")
    expect((await upload({ title: " " })).status).toBe(422)
    expect(storedFiles.size).toBe(0)
  })

  test("leave nothing behind when saving fails", async () => {
    const response = await upload({ clientId: "unknown" })
    expect(await codeOf(response)).toBe("INVALID_REFERENCE")
    expect(storedFiles.size).toBe(0)
    expect(await db.$count(documentTrash)).toBe(0)
  })

  test("are deleted with the document, if necessary later", async () => {
    const lukas = await joinTeam()
    const id = await add()
    await sendForm(`/documents/${id}/versions`, form({ note: "" }, "neu"))
    expect(storedFiles.size).toBe(2)
    expect((await send("DELETE", `/documents/${id}`, lukas)).status).toBe(403)

    const log = spyOn(console, "error").mockImplementation(() => {})
    const broken = spyOn(memoryStorage, "delete").mockRejectedValue(new Error("down"))
    expect((await send("DELETE", `/documents/${id}`)).status).toBe(200)
    broken.mockRestore()
    log.mockRestore()
    expect(await db.$count(documentVersion)).toBe(0)
    expect(storedFiles.size).toBe(2)
    expect((await send("DELETE", `/documents/${await add()}`)).status).toBe(200)
    expect(storedFiles.size).toBe(0)
    expect(await db.$count(documentTrash)).toBe(0)
  })
})

describe("versions", () => {
  test("are added, kept and restored", async () => {
    const id = await add({}, "eins")
    await sendForm(`/documents/${id}/versions`, form({ note: "Korrektur" }, "zwei"))
    await send("PUT", `/documents/${id}/versions/1/text`, cookie, { text: "eins" })
    const restored = await send("POST", `/documents/${id}/versions/1/restore`)
    expect(await restored.json()).toEqual({ id, version: 3, fileType: "text/plain" })
    expect([await download(id, 1), await download(id, 2), await download(id, 3)]).toEqual([
      "eins",
      "zwei",
      "eins",
    ])
    const { versions, currentVersion } = await read(id)
    expect(currentVersion).toBe(3)
    expect(versions.map(({ note }) => note)).toEqual(["Version 1 wiederhergestellt", "Korrektur", ""])
    expect(versions[0].textStatus).toBe("done")
    expect((await send("GET", `/documents/${id}/versions/4/file`)).status).toBe(404)
  })

  test("get different numbers when added at the same time", async () => {
    const id = await add()
    const responses = await Promise.all(
      ["a", "b", "c"].map((text) => sendForm(`/documents/${id}/versions`, form({ note: "" }, text)))
    )
    expect(responses.map(({ status }) => status)).toEqual([200, 200, 200])
    expect((await read(id)).versions.map(({ number }) => number)).toEqual([4, 3, 2, 1])
  })
})

describe("search", () => {
  test("finds inflections, parts of words, titles and clients", async () => {
    const clientId = await addClient()
    const id = await add({ title: "Wohnung", clientId })
    const text = "Die Kündigung des Mietvertrages erfolgte fristlos.\0"
    const list = await (await send("GET", "/documents")).json()
    expect(list.unread).toEqual([{ id, version: 1, fileType: "text/plain" }])
    expect(await find("Kündigung")).toEqual([])
    await send("PUT", `/documents/${id}/versions/1/text`, cookie, { text })
    await add({ title: "Anderes" })

    for (const search of ["Kündigungen", "vertrag", "fristl", "wohnung kündigung", "schmidt"]) {
      expect(await find(search)).toEqual(["Wohnung"])
    }
    for (const search of ["Kündigung Anderes", "!?", "50%"]) expect(await find(search)).toEqual([])
    expect(await find("", `&clientId=${clientId}`)).toEqual(["Wohnung"])
    expect(await find("", "&category=court")).toEqual([])
    const hit = await (await send("GET", "/documents?search=vertrag")).json()
    expect(hit.documents[0].snippet).toContain("Mietvertrages")
    expect(hit.unread).toHaveLength(1)
    const mixed = await (await send("GET", "/documents?search=k%C3%BCndigungen%20vertrag")).json()
    expect(mixed.documents[0].snippet).toContain("\u0002Kündigung\u0003")
  })

  test("looks at the current version only", async () => {
    const id = await add()
    await send("PUT", `/documents/${id}/versions/1/text`, cookie, { text: "Vergleich" })
    expect(await find("Vergleich")).toEqual(["Notiz"])
    await sendForm(`/documents/${id}/versions`, form({ note: "" }))
    expect(await find("Vergleich")).toEqual([])
  })

  test("copes with very long and empty texts", async () => {
    const id = await add()
    const save = async (text: string) => {
      expect((await send("PUT", `/documents/${id}/versions/1/text`, cookie, { text })).status).toBe(200)
      return (await read(id)).versions[0].textStatus
    }
    const words = Array.from({ length: 80_000 }, (_, index) => `wört${index.toString(36)}`)
    expect(await save(words.join(" "))).toBe("partial")
    expect(await save(" \n")).toBe("empty")
  })
})

describe("templates", () => {
  const template = {
    title: "Vollmacht",
    category: "authority",
    content: "# Vollmacht\n{{mandant.briefanrede}}\n{{mandant.ort}}, {{datum}}",
  }

  test("become documents once every gap is filled", async () => {
    const clientId = await addClient()
    const { id } = await (await send("POST", "/document-templates", cookie, template)).json()
    await send("PATCH", `/document-templates/${id}`, cookie, { ...template, title: "Prozessvollmacht" })
    expect(await (await send("GET", "/document-templates")).json()).toMatchObject([
      { id, title: "Prozessvollmacht", updatedBy: "Julia Meyer" },
    ])

    const fill = { content: template.content, clientId, caseId: "" }
    const { content } = await (await send("POST", "/document-templates/fill", cookie, fill)).json()
    expect(content).toContain("Sehr geehrte Frau Schmidt,\n{{mandant.ort}}")
    const values = { title: "Vollmacht", category: "authority", clientId, caseId: "", format: "docx", content }
    expect(await codeOf(await send("POST", "/documents/generate", cookie, values))).toBe("PLACEHOLDERS_LEFT")
    const finished = { ...values, content: content.replace("{{mandant.ort}}", "Berlin") }
    const created = await (await send("POST", "/documents/generate", cookie, finished)).json()
    expect(await find("Berlin")).toEqual(["Vollmacht"])
    expect((await read(created.id)).source).toEqual({ content: finished.content, format: "docx" })

    const next = { content: "**Neu** gefasst", format: "pdf", note: "" }
    await send("POST", `/documents/${created.id}/versions/generate`, cookie, next)
    expect((await read(created.id)).versions[0].fileName).toBe("Vollmacht.pdf")
    expect(await find("Neu gefasst")).toEqual(["Vollmacht"])
    // Nobody can replace the known text of a written document.
    await send("PUT", `/documents/${created.id}/versions/2/text`, cookie, { text: "falsch" })
    expect(await find("falsch")).toEqual([])

    expect((await send("DELETE", `/document-templates/${id}`)).status).toBe(200)
    expect((await send("DELETE", `/document-templates/${id}`)).status).toBe(404)
  })
})

describe("sharing", () => {
  const share = (id: string, version = 1, notify = false) =>
    send("POST", `/documents/${id}/share`, cookie, { version, notify })

  test("shows clients exactly the shared version", async () => {
    const clientId = await addClient()
    const portal = await joinPortal(clientId)
    const id = await add({ title: "Geheimer Entwurf", clientId }, "freigegeben")
    await sendForm(`/documents/${id}/versions`, form({ note: "" }, "intern"))
    const listed = async () => (await (await send("GET", "/portal", portal)).json())[0].documents
    const open = (as = portal) => send("GET", `/portal/${clientId}/documents/${id}/file`, as)
    expect(await listed()).toEqual([])
    expect((await open()).status).toBe(404)

    clearSentEmails()
    expect((await share(id, 1, true)).status).toBe(200)
    expect(sentEmails).toHaveLength(1)
    expect(sentEmails[0]).toMatchObject({
      to: [anna],
      subject: "Neues Dokument von Kanzlei Westend",
    })
    expect(JSON.stringify(sentEmails)).not.toContain("Entwurf")
    expect(await listed()).toMatchObject([{ id, title: "Geheimer Entwurf", fileName: "Notiz.txt" }])
    expect(await (await open()).text()).toBe("freigegeben")
    expect((await open("")).status).toBe(401)
    // Portal users reach nothing else.
    expect((await send("GET", `/documents/${id}`, portal)).status).toBe(403)

    await send("DELETE", `/documents/${id}/share`)
    expect((await open()).status).toBe(404)
    const actions = await actionsOf(clientId)
    for (const action of [
      "document-added",
      "document-changed",
      "document-shared",
      "document-read-by-client",
      "document-unshared",
    ] as const) {
      expect(actions).toContain(action)
    }
  })

  test("needs a client and ends when the document moves to another one", async () => {
    const id = await add()
    expect(await codeOf(await share(id))).toBe("NO_CLIENT")
    expect((await share(id, 9)).status).toBe(404)
    const move = (clientId: string) =>
      send("PATCH", `/documents/${id}`, cookie, { title: "Neu", category: "court", clientId, caseId: "" })
    const first = await addClient()
    await move(first)
    expect((await share(id)).status).toBe(200)
    await move(first)
    expect((await read(id)).sharedVersion).toBe(1)
    await move(await addClient({ lastName: "Koch" }))
    expect(await read(id)).toMatchObject({ sharedVersion: null, title: "Neu", category: "court" })
  })

  test("clients see only their own documents", async () => {
    const own = await addClient()
    const other = await addClient({ lastName: "Koch" })
    const portal = await joinPortal(own)
    const id = await add({ clientId: other })
    await share(id)
    for (const clientId of [own, other]) {
      expect((await send("GET", `/portal/${clientId}/documents/${id}/file`, portal)).status).toBe(404)
    }
  })
})

test("a deleted client takes documents and files along", async () => {
  const clientId = await addClient()
  await add({ clientId })
  const exported = await (await send("POST", `/clients/${clientId}/export`)).json()
  expect(exported.data.Dokumente).toMatchObject([{ Bezeichnung: "Notiz", Versionen: 1 }])
  await add({ title: "Bleibt" })
  expect((await send("DELETE", `/clients/${clientId}`)).status).toBe(200)
  expect(await find("")).toEqual(["Bleibt"])
  expect(storedFiles.size).toBe(1)
})

test("access ends at the own Kanzlei and needs a login", async () => {
  const id = await add()
  const { id: templateId } = await (
    await send("POST", "/document-templates", cookie, { title: "A", category: "other", content: "B" })
  ).json()
  const stranger = await found("other@advoc8.test", "Kanzlei Nord")
  const input = { title: "x", category: "other", clientId: "", caseId: "" }
  const requests: Array<[string, string, object?]> = [
    ["GET", `/documents/${id}`],
    ["PATCH", `/documents/${id}`, input],
    ["DELETE", `/documents/${id}`],
    ["GET", `/documents/${id}/versions/1/file`],
    ["POST", `/documents/${id}/versions/1/restore`],
    ["POST", `/documents/${id}/versions/generate`, { content: "x", format: "pdf", note: "" }],
    ["PUT", `/documents/${id}/versions/1/text`, { text: "x" }],
    ["POST", `/documents/${id}/share`, { version: 1, notify: false }],
    ["DELETE", `/documents/${id}/share`],
    ["PATCH", `/document-templates/${templateId}`, { title: "x", category: "other", content: "x" }],
    ["DELETE", `/document-templates/${templateId}`],
  ]
  for (const [method, path, body] of requests) {
    expect((await send(method, path, stranger, body)).status).toBe(404)
    expect((await send(method, path, "", body)).status).toBe(401)
  }
  const version = await sendForm(`/documents/${id}/versions`, form({ note: "" }), stranger)
  expect(version.status).toBe(404)
  const clientId = await addClient()
  expect(await codeOf(await upload({ clientId }, undefined, undefined, stranger))).toBe("INVALID_REFERENCE")
  const fill = { content: "{{mandant.name}}", clientId, caseId: "" }
  expect((await send("POST", "/document-templates/fill", stranger, fill)).status).toBe(400)
  expect((await (await send("GET", "/documents", stranger)).json()).total).toBe(0)
  expect(await (await send("GET", "/document-templates", stranger)).json()).toEqual([])
  expect(storedFiles.size).toBe(1)
})
