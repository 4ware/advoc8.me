import { beforeEach, describe, expect, test } from "bun:test"
import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAiApi } from "@/features/ai/api"
import { AiError } from "@/features/ai/lib/ai-error"
import type { Assistant } from "@/features/ai/lib/assistant"
import { DAILY_AI_LIMIT, type Suggestion } from "@/features/ai/types/ai"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import { createCaseApi } from "@/features/cases/api"
import { createClientApi } from "@/features/clients/api"
import { getToday } from "@/features/clients/lib/retention"
import { emptyClient } from "@/features/clients/types/client"
import { createDocumentApi } from "@/features/documents/api"
import { createTaskApi } from "@/features/tasks/api"
import { emptyTask } from "@/features/tasks/types/task"
import { createTeamApi } from "@/features/team/api"
import { createWorkflowApi } from "@/features/workflows/api"
import { emptyStep, emptyWorkflow } from "@/features/workflows/types/workflow"
import type { Database } from "@/lib/db"
import { aiUsage, clientAuditLog } from "@/lib/db/schema"
import { createFakeAssistant } from "@/tests/assistant"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"
import { NativeFile, NativeForm } from "@/tests/native-form"
import { storedFiles } from "@/tests/storage"

const baseURL = "http://localhost:3000"
const secret = "test-secret-with-at-least-32-characters"
const password = "sicheres-passwort"
const letter = "Binnen zwei Wochen nach Zustellung ist die Verteidigung anzuzeigen. Zugestellt am 03.12.2026."
const active = { enabled: true, confirmed: true, autoAnalyze: false, autoCategory: false }
const period = {
  kind: "deadline",
  title: "Verteidigung anzeigen",
  deadlineType: "court",
  presetId: "zpo-276",
  statedOn: null,
  time: null,
  eventOn: "2026-12-03",
  amount: 2,
  unit: "weeks",
  legalBasis: null,
  quote: "Binnen zwei Wochen nach Zustellung",
}
const hearing = {
  ...period,
  kind: "appointment",
  title: "Verhandlung",
  presetId: null,
  statedOn: "2027-02-01",
  time: "09:30",
  eventOn: null,
  amount: null,
  unit: null,
  quote: "Termin am 1. Februar",
}
const result = {
  category: "court",
  title: "Verfügung des Landgerichts",
  summary: "Das Gericht setzt Fristen.",
  keyPoints: ["1 O 1/26"],
  deadlines: [period, hearing],
}

let db: Database
let app: { handle: (request: Request) => Promise<Response> }
let cookie: string
let fake: ReturnType<typeof createFakeAssistant>
let assistant: Assistant | null

beforeEach(async () => {
  clearSentEmails()
  storedFiles.clear()
  db = await createTestDb()
  fake = createFakeAssistant()
  fake.answerWith(result)
  assistant = fake.assistant
  const auth = createAuth({ db, secret, baseURL })
  const deps = () => ({ auth, db, secret, baseURL })
  app = new Elysia({ prefix: "/api" })
    .use(createAuthApi(() => auth))
    .use(createTeamApi(deps))
    .use(createClientApi(deps))
    .use(createCaseApi(deps))
    .use(createDocumentApi(deps))
    .use(createTaskApi(deps))
    .use(createWorkflowApi(deps))
    .use(createAiApi(() => ({ auth, db, assistant })))
  cookie = await found("julia@advoc8.test")
})

function send(method: string, path: string, body?: object, as = cookie) {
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
async function call(method: string, path: string, body?: object, as = cookie) {
  const response = await send(method, path, body, as)
  expect(response.status, `${method} ${path}`).toBe(200)
  return response.json()
}
const codeOf = async (response: Response) => [response.status, (await response.json()).code]
const cookieOf = (response: Response) =>
  response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ")
const lastLink = () =>
  new URL(sentEmails[sentEmails.length - 1].text.match(/http:\/\/localhost:3000\S+/)![0])

async function found(email: string, organizationName = "Kanzlei Westend") {
  await send("POST", "/auth/sign-up/email", { organizationName, name: "Julia Meyer", email, password }, "")
  return cookieOf(await app.handle(new Request(lastLink())))
}
async function joinTeam(email = "lukas@advoc8.test") {
  await send("POST", "/team/invitations", { email, position: "trainee", isAdmin: false })
  const { searchParams } = lastLink()
  const invitation = {
    invitationId: searchParams.get("id"),
    invitationToken: searchParams.get("token"),
  }
  await send("POST", "/auth/sign-up/email", { email, name: "Lukas Weber", password, ...invitation }, "")
  return cookieOf(await send("POST", "/auth/sign-in/email", { email, password }, ""))
}
const addClient = async (lastName = "Schmidt"): Promise<string> =>
  (await call("POST", "/clients", { ...emptyClient, lastName, opponents: [] })).id

async function upload(clientId = "", text: string | null = letter): Promise<string> {
  const form = new NativeForm()
  form.append("file", new NativeFile([letter], "Scan.txt", { type: "text/plain" }), "Scan.txt")
  for (const [name, value] of Object.entries({ title: "Scan", category: "other", clientId, caseId: "" })) {
    form.append(name, value)
  }
  const response = await app.handle(
    new Request(`${baseURL}/api/documents`, {
      method: "POST",
      headers: { origin: baseURL, cookie },
      body: form,
    })
  )
  expect(response.status).toBe(200)
  const { id } = await response.json()
  if (text !== null) await call("PUT", `/documents/${id}/versions/1/text`, { text })
  return id
}
const analyze = (id: string) => send("POST", `/ai/documents/${id}/analyze`)

describe("settings", () => {
  test("AI is off until an owner or admin confirms and switches it on", async () => {
    const id = await upload()
    expect(await codeOf(await analyze(id))).toEqual([403, "DISABLED"])
    expect(fake.requests).toHaveLength(0)

    expect((await send("PUT", "/ai/settings", { ...active, confirmed: false })).status).toBe(422)
    const lukas = await joinTeam()
    expect(await codeOf(await send("PUT", "/ai/settings", active, lukas))).toEqual([403, "FORBIDDEN"])
    await call("PUT", "/ai/settings", active)
    expect(await call("GET", "/ai/settings", undefined, lukas)).toMatchObject({
      isActive: true,
      confirmedBy: "Julia Meyer",
      canManage: false,
    })
    await call("PUT", "/ai/settings", { ...active, enabled: false })
    expect(await codeOf(await analyze(id))).toEqual([403, "DISABLED"])
  })

  test("nothing works without a key or a login", async () => {
    await call("PUT", "/ai/settings", active)
    assistant = null
    expect(await codeOf(await analyze(await upload()))).toEqual([503, "NOT_CONFIGURED"])
    expect(await call("GET", "/ai/settings")).toMatchObject({ isConfigured: false, isActive: false })
    expect(await codeOf(await send("GET", "/ai/settings", undefined, ""))).toEqual([401, "UNAUTHORIZED"])
  })

  test("stops at the daily limit", async () => {
    await call("PUT", "/ai/settings", active)
    const id = await upload()
    expect((await analyze(id)).status).toBe(200)
    await db.update(aiUsage).set({ requests: DAILY_AI_LIMIT })
    expect(await codeOf(await analyze(id))).toEqual([429, "LIMIT_REACHED"])
    expect(fake.requests).toHaveLength(1)
    await db.update(aiUsage).set({ day: "2020-01-01" })
    expect((await analyze(id)).status).toBe(200)
  })
})

describe("documents", () => {
  beforeEach(() => call("PUT", "/ai/settings", active))

  test("are summarized, classified and searched for dates", async () => {
    const clientId = await addClient()
    const id = await upload(clientId)
    expect(await call("GET", `/ai/documents/${id}`)).toEqual({ analysis: null, suggestions: [] })
    expect((await analyze(id)).status).toBe(200)
    expect(fake.requests[0].input).toContain(letter)

    const { analysis, suggestions } = await call("GET", `/ai/documents/${id}`)
    expect(analysis).toMatchObject({
      category: "court",
      summary: "Das Gericht setzt Fristen.",
      isPartial: false,
      model: "test-model",
      createdBy: "Julia Meyer",
    })
    expect(suggestions).toMatchObject([
      { dueOn: "2026-12-17", legalBasis: "§ 276 Abs. 1 ZPO", isQuoteFound: true, status: "open" },
      { dueOn: "2027-02-01", dueTime: "09:30", isQuoteFound: false },
    ])
    // Only a suggestion: neither the document nor the calendar has changed.
    expect((await call("GET", `/documents/${id}`)).category).toBe("other")
    expect((await call("GET", "/tasks")).total).toBe(0)

    const log = await db
      .select()
      .from(clientAuditLog)
      .where(eq(clientAuditLog.action, "document-analyzed"))
    expect(log).toHaveLength(1)
    const exported = await call("POST", `/clients/${clientId}/export`)
    expect(exported.data.Dokumente[0]["Zusammenfassung durch KI"]).toBe("Das Gericht setzt Fristen.")
  })

  test("need a text", async () => {
    expect(await codeOf(await analyze(await upload("", null)))).toEqual([409, "TEXT_NOT_READ"])
    expect(await codeOf(await analyze(await upload("", " ")))).toEqual([409, "NO_TEXT"])
    expect(fake.requests).toHaveLength(0)
  })

  test("keep the old result when the service fails", async () => {
    const id = await upload()
    await analyze(id)
    fake.answerWith(new AiError("SERVICE_UNAVAILABLE"))
    expect(await codeOf(await analyze(id))).toEqual([503, "SERVICE_UNAVAILABLE"])
    expect((await call("GET", `/ai/documents/${id}`)).suggestions).toHaveLength(2)
  })

  test("can be filed by themselves, which starts workflows", async () => {
    await call("PUT", "/ai/settings", { ...active, autoCategory: true })
    await call("POST", "/workflows", {
      ...emptyWorkflow,
      name: "Gerichtspost",
      trigger: "document-filed",
      category: "court",
      steps: [{ ...emptyStep, title: "Fristen prüfen" }],
    })
    const id = await upload()
    await analyze(id)
    expect((await call("GET", `/documents/${id}`)).category).toBe("court")
    expect((await call("GET", "/tasks")).tasks).toMatchObject([{ title: "Fristen prüfen" }])

    // A choice someone has made stays.
    fake.answerWith({ ...result, category: "contract" })
    await analyze(id)
    expect((await call("GET", `/documents/${id}`)).category).toBe("court")
  })

  test("stay within their Kanzlei", async () => {
    const id = await upload()
    await analyze(id)
    const [{ id: suggestionId }] = (await call("GET", "/ai/suggestions")).suggestions
    const other = await found("fremd@advoc8.test", "Kanzlei Nord")
    await call("PUT", "/ai/settings", active, other)
    for (const [method, path] of [
      ["GET", `/ai/documents/${id}`],
      ["POST", `/ai/documents/${id}/analyze`],
      ["POST", `/ai/suggestions/${suggestionId}/dismiss`],
    ]) {
      expect((await send(method, path, undefined, other)).status).toBe(404)
    }
    expect((await call("GET", "/ai/suggestions", undefined, other)).total).toBe(0)
    expect(
      (await send("POST", "/ai/draft", { ...draft, documentId: id }, other)).status
    ).toBe(404)
  })
})

describe("suggestions", () => {
  let documentId: string
  let first: Suggestion
  let second: Suggestion
  const task = (assigneeUserId: string) => ({
    ...emptyTask,
    kind: "deadline",
    title: "Verteidigung anzeigen",
    dueOn: "2026-12-17",
    reminderOn: "2026-12-14",
    assigneeUserId,
  })
  const getUserId = async (): Promise<string> =>
    (await call("GET", "/clients/colleagues"))[0].userId

  beforeEach(async () => {
    await call("PUT", "/ai/settings", active)
    documentId = await upload(await addClient())
    await analyze(documentId)
    ;({ suggestions: [first, second] } = await call("GET", "/ai/suggestions"))
  })

  test("become a deadline only once and still need to be verified", async () => {
    const input = task(await getUserId())
    const { id } = await call("POST", `/ai/suggestions/${first.id}/accept`, input)
    expect((await call("GET", `/tasks/${id}`)).task).toMatchObject({ verifiedBy: "", status: "open" })
    expect(await codeOf(await send("POST", `/ai/suggestions/${first.id}/accept`, input))).toEqual([
      409,
      "ALREADY_DECIDED",
    ])
    expect((await call("GET", "/tasks")).total).toBe(1)
    const { suggestions } = await call("GET", `/ai/documents/${documentId}`)
    expect(suggestions[0]).toMatchObject({ status: "accepted", taskId: id, decidedBy: "Julia Meyer" })
  })

  test("stay open when the deadline can't be saved", async () => {
    expect(await codeOf(await send("POST", `/ai/suggestions/${first.id}/accept`, task("unknown")))).toEqual([
      400,
      "INVALID_REFERENCE",
    ])
    expect((await call("GET", "/ai/suggestions")).total).toBe(2)
  })

  test("that were dismissed don't come back with the next evaluation", async () => {
    await call("POST", `/ai/suggestions/${second.id}/dismiss`)
    await analyze(documentId)
    const { suggestions, total } = await call("GET", "/ai/suggestions")
    expect(total).toBe(1)
    expect(suggestions[0].title).toBe("Verteidigung anzeigen")
  })
})

const draft = {
  instruction: "Frist verlängern",
  content: "",
  clientId: "",
  caseId: "",
  includeFacts: false,
  documentId: "",
}

describe("drafts", () => {
  beforeEach(() => call("PUT", "/ai/settings", active))

  test("get the client's name here, not from the service", async () => {
    const clientId = await addClient()
    const { id: caseId } = await call("POST", "/cases", {
      clientId,
      title: "Kündigungsschutz",
      area: "labor",
      description: "Kündigung am 1. Dezember",
      responsibleUserId: "",
      openedOn: getToday(),
      opponents: ["Nordbau GmbH"],
    })
    fake.answerWith({ content: "## Frist\n{{mandant.name}} gegen {{gegner}}: {{ergänzen: Datum}}" })
    const input = { ...draft, clientId, caseId }
    expect(await call("POST", "/ai/draft", input)).toEqual({
      content: "# Frist\nSchmidt gegen Nordbau GmbH: {{ergänzen: Datum}}",
    })
    expect(fake.requests[0].input).toBe("Auftrag: Frist verlängern")

    await call("POST", "/ai/draft", { ...input, includeFacts: true, content: "Bisher" })
    expect(fake.requests[1].input).toContain("Kündigung am 1. Dezember")
    expect(fake.requests[1].input).toContain("<text>\nBisher\n</text>")
    expect(fake.requests[1].input).not.toMatch(/Schmidt|Nordbau/)
  })

  test("never use the document of another client", async () => {
    const documentId = await upload(await addClient())
    const clientId = await addClient("Weber")
    expect(await codeOf(await send("POST", "/ai/draft", { ...draft, clientId, documentId }))).toEqual([
      400,
      "INVALID_REFERENCE",
    ])
    expect(fake.requests).toHaveLength(0)
  })
})
