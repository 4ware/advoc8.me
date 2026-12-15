import { beforeEach, describe, expect, test } from "bun:test"
import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import { createCaseApi } from "@/features/cases/api"
import { emptyParty, type CaseDetail, type CaseItem } from "@/features/cases/types/case"
import { createClientApi } from "@/features/clients/api"
import { getToday } from "@/features/clients/lib/retention"
import { emptyClient, type ClientDetail } from "@/features/clients/types/client"
import { createDocumentApi, createTemplateApi } from "@/features/documents/api"
import { createTaskApi } from "@/features/tasks/api"
import { emptyTask } from "@/features/tasks/types/task"
import { createTeamApi } from "@/features/team/api"
import { addDays } from "@/lib/day"
import type { Database } from "@/lib/db"
import { caseLog, client } from "@/lib/db/schema"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"

const baseURL = "http://localhost:3000"
const secret = "test-secret-with-at-least-32-characters"
const password = "sicheres-passwort"
const today = getToday()
const year = today.slice(2, 4)

let db: Database
let app: { handle: (request: Request) => Promise<Response> }
let cookie: string
let clientId: string

beforeEach(async () => {
  clearSentEmails()
  db = await createTestDb()
  const auth = createAuth({ db, secret, baseURL })
  const deps = () => ({ auth, db, secret, baseURL })
  app = new Elysia({ prefix: "/api" })
    .use(createAuthApi(() => auth))
    .use(createTeamApi(deps))
    .use(createClientApi(deps))
    .use(createCaseApi(deps))
    .use(createDocumentApi(deps))
    .use(createTemplateApi(deps))
    .use(createTaskApi(deps))
  cookie = await found("julia@advoc8.test")
  clientId = await addClient("Schmidt")
})

const send = (method: string, path: string, body?: object, as = cookie) =>
  app.handle(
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
const cookieOf = (response: Response) =>
  response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ")
const linkInEmail = () =>
  new URL(sentEmails.at(-1)!.text.match(/http:\/\/localhost:3000\S+/)![0])
const codeOf = async (response: Promise<Response>) => (await (await response).json()).code

async function found(email: string, organizationName = "Kanzlei Westend") {
  await send("POST", "/auth/sign-up/email", { organizationName, name: "Julia Meyer", email, password }, "")
  return cookieOf(await app.handle(new Request(linkInEmail())))
}

async function joinTeam() {
  const email = "lukas@advoc8.test"
  await send("POST", "/team/invitations", { email, position: "trainee", isAdmin: false })
  const { searchParams } = linkInEmail()
  await send("POST", "/auth/sign-up/email", {
    email,
    name: "Lukas Weber",
    password,
    invitationId: searchParams.get("id"),
    invitationToken: searchParams.get("token"),
  }, "")
  return cookieOf(await send("POST", "/auth/sign-in/email", { email, password }, ""))
}

async function create(path: string, values: object, as = cookie): Promise<string> {
  const response = await send("POST", path, values, as)
  expect(response.status).toBe(200)
  return (await response.json()).id
}
const addClient = (lastName: string, opponents: string[] = []) =>
  create("/clients", { ...emptyClient, lastName, opponents })
const caseValues = (more: object = {}) => ({
  clientId,
  title: "Schmidt ./. Nordbau",
  area: "labor",
  description: "",
  responsibleUserId: "",
  openedOn: today,
  opponents: [],
  ...more,
})
const addCase = (more: object = {}) => create("/cases", caseValues(more))
const read = async (id: string): Promise<CaseDetail> => (await send("GET", `/cases/${id}`)).json()
const readClient = async (id = clientId): Promise<ClientDetail> =>
  (await send("GET", `/clients/${id}`)).json()
const list = async (query = ""): Promise<CaseItem[]> =>
  (await (await send("GET", `/cases?${query}`)).json()).cases
const titles = async (query = "") => (await list(query)).map(({ title }) => title)
const historyOf = async (id: string) =>
  (await read(id)).log.map(({ action, detail }) => `${action} ${detail}`.trim()).reverse()
const todo = (more: object = {}) => ({
  ...emptyTask,
  kind: "follow-up",
  title: "Akte prüfen",
  clientId,
  dueOn: addDays(today, 7),
  ...more,
})
const letter = (more: object = {}) => ({
  title: "Klage",
  category: "pleading",
  clientId: "",
  caseId: "",
  content: "Text",
  format: "pdf",
  ...more,
})

describe("cases", () => {
  test("get file numbers that count up per Kanzlei", async () => {
    const ids = await Promise.all([addCase(), addCase()])
    const references = await Promise.all(ids.map(async (id) => (await read(id)).reference))
    expect(references.sort()).toEqual([`1/${year}`, `2/${year}`])

    // Deleting the client deletes the cases, but frees no numbers.
    const other = await addClient("Neu")
    expect((await send("DELETE", `/clients/${clientId}`)).status).toBe(200)
    expect(await list()).toEqual([])
    const next = await create("/cases", caseValues({ clientId: other }))
    expect((await read(next)).reference).toBe(`3/${year}`)
  })

  test("are found by number, title, client and parties", async () => {
    const id = await addCase({ opponents: ["Nordbau GmbH"] })
    await addCase({ title: "Mietsache", area: "tenancy" })
    await send("POST", `/cases/${id}/parties`, {
      ...emptyParty,
      role: "court",
      name: "Arbeitsgericht Berlin",
      reference: "4 Ca 17/26",
    })
    expect(await titles(`search=${encodeURIComponent(`1/${year}`)}`)).toEqual(["Schmidt ./. Nordbau"])
    expect(await titles("search=mietsache")).toEqual(["Mietsache"])
    expect(await titles("search=schmidt")).toHaveLength(2)
    expect(await titles("search=4%20ca%2017")).toEqual(["Schmidt ./. Nordbau"])
    expect(await titles("search=%25")).toEqual([])
    expect(await titles("area=tenancy")).toEqual(["Mietsache"])
    expect((await list("search=nordbau"))[0].opponents).toEqual(["Nordbau GmbH"])
    const summary = await (await send("GET", "/cases/summary")).json()
    expect(summary.openCases).toBe(2)
    // The court was added last, so this case is the latest.
    expect(summary.recent[0].id).toBe(id)
  })

  test("belong to one Kanzlei only", async () => {
    const id = await addCase()
    const stranger = await found("fremd@advoc8.test", "Andere Kanzlei")
    for (const [method, path, body] of [
      ["GET", `/cases/${id}`],
      ["PATCH", `/cases/${id}`, caseValues()],
      ["POST", `/cases/${id}/status`, { status: "closed", note: "" }],
      ["POST", `/cases/${id}/parties`, { ...emptyParty, name: "X" }],
      ["POST", `/cases/${id}/notes`, { content: "X" }],
    ] as Array<[string, string, object?]>) {
      expect((await send(method, path, body, stranger)).status).toBe(404)
    }
    expect((await (await send("GET", "/cases", undefined, stranger)).json()).total).toBe(0)
    expect(await codeOf(send("POST", "/cases", caseValues(), stranger))).toBe("INVALID_REFERENCE")
    const task = { ...emptyTask, title: "X", dueOn: today, caseId: id }
    expect((await send("POST", "/tasks", { ...task, clientId }, stranger)).status).toBe(400)
    expect((await send("POST", "/documents/generate", letter({ caseId: id }), stranger)).status).toBe(400)
    expect((await send("GET", "/cases", undefined, "")).status).toBe(401)
  })

  test("check dates and people", async () => {
    expect(await codeOf(send("POST", "/cases", caseValues({ openedOn: addDays(today, 1) })))).toBe("INVALID_DATE")
    expect(await codeOf(send("POST", "/cases", caseValues({ responsibleUserId: "x" })))).toBe("INVALID_REFERENCE")
    const id = await addCase()
    expect((await send("PATCH", `/cases/${id}`, caseValues({ title: "Neu" }))).status).toBe(200)
    expect((await read(id)).data.title).toBe("Neu")
  })
})

describe("parties", () => {
  test("on the other side count in conflict checks", async () => {
    const id = await addCase()
    expect((await readClient()).conflictStatus).toBe("clear")
    await create("/clients", { ...emptyClient, type: "company", companyName: "Nordbau GmbH", opponents: [] })
    await send("POST", `/cases/${id}/parties`, { ...emptyParty, name: "Nordbau" })
    const checked = await readClient()
    expect(checked.conflictStatus).toBe("review")
    expect(checked.conflictCheck!.matches[0]).toMatchObject({ matchedName: "Nordbau GmbH", critical: true })

    // And the other way round: a new client who is an opponent in a case.
    const search = await send("POST", "/clients/conflicts/search", { clientName: "Nordbau AG", opponents: [] })
    expect(await search.json()).toContainEqual(
      expect.objectContaining({ matchedAs: "opponent", clientId, critical: true })
    )
  })

  test("are changed and removed", async () => {
    const id = await addCase({ opponents: ["Nordbau"] })
    const [party] = (await read(id)).parties
    const path = `/cases/${id}/parties/${party.id}`
    expect((await send("PATCH", path, { ...party, role: "witness", name: "Max Zeuge" })).status).toBe(200)
    expect((await read(id)).parties[0]).toMatchObject({ role: "witness", name: "Max Zeuge" })
    expect((await send("DELETE", path)).status).toBe(200)
    expect((await send("DELETE", path)).status).toBe(404)
    expect((await historyOf(id)).slice(-2)).toEqual([
      "party-changed Zeugin oder Zeuge: Max Zeuge",
      "party-removed Zeugin oder Zeuge: Max Zeuge",
    ])
  })
})

test("notes can be deleted by their author and by managers", async () => {
  const id = await addCase()
  const lukas = await joinTeam()
  await send("POST", `/cases/${id}/notes`, { content: "Von Julia" })
  await send("POST", `/cases/${id}/notes`, { content: "Von Lukas" }, lukas)
  const [own, others] = (await (await send("GET", `/cases/${id}`, undefined, lukas)).json()).notes
  expect([own.canDelete, others.canDelete]).toEqual([true, false])
  expect((await send("DELETE", `/cases/${id}/notes/${others.id}`, undefined, lukas)).status).toBe(403)
  expect((await send("DELETE", `/cases/${id}/notes/${own.id}`)).status).toBe(200)
  expect((await read(id)).notes).toHaveLength(1)
})

describe("status", () => {
  const setStatus = (id: string, status: string, note = "") =>
    send("POST", `/cases/${id}/status`, { status, note })

  test("closes only when nothing is open", async () => {
    const id = await addCase()
    const taskId = await create("/tasks", todo({ caseId: id }))
    expect((await list())[0].nextTask).toMatchObject({ id: taskId, title: "Akte prüfen" })
    expect(await list("filter=without-task")).toEqual([])
    expect(await codeOf(setStatus(id, "closed"))).toBe("OPEN_TASKS")

    await send("POST", `/tasks/${taskId}/close`, { status: "done", note: "" })
    expect(await titles("filter=without-task")).toHaveLength(1)
    expect((await setStatus(id, "closed", "Vergleich")).status).toBe(200)
    expect(await read(id)).toMatchObject({ status: "closed", closedOn: today })
    expect(await list("filter=without-task")).toEqual([])
    expect(await codeOf(setStatus(id, "closed"))).toBe("INVALID_STATUS")

    // Nothing new gets lost in it either.
    expect(await codeOf(send("POST", "/tasks", todo({ caseId: id })))).toBe("CASE_CLOSED")
    expect(await codeOf(send("POST", `/tasks/${taskId}/reopen`))).toBe("CASE_CLOSED")
    expect((await setStatus(id, "open")).status).toBe(200)
    expect((await read(id)).closedOn).toBeNull()
    expect(await historyOf(id)).toEqual([
      `created Aktenzeichen 1/${year}`,
      expect.stringContaining("task-added Wiedervorlage: Akte prüfen. Fällig am"),
      "task-done Wiedervorlage: Akte prüfen",
      "status-changed Laufend → Abgeschlossen. Vergleich",
      "status-changed Abgeschlossen → Laufend",
    ])
  })

  test("keeps mandate and cases in line", async () => {
    const id = await addCase()
    expect((await send("POST", `/clients/${clientId}/status`, { status: "active" })).status).toBe(200)
    const end = () => send("POST", `/clients/${clientId}/status`, { status: "ended", endedOn: today })
    expect(await codeOf(end())).toBe("OPEN_CASES")
    await setStatus(id, "closed")
    expect((await end()).status).toBe(200)
    expect(await codeOf(setStatus(id, "open"))).toBe("CLIENT_ENDED")
    expect(await codeOf(send("POST", "/cases", caseValues()))).toBe("CLIENT_ENDED")
  })
})

describe("tasks and documents", () => {
  test("only fit cases of their client", async () => {
    const id = await addCase()
    const other = await addClient("Neu")
    expect(await codeOf(send("POST", "/tasks", todo({ caseId: id, clientId: other })))).toBe("INVALID_REFERENCE")
    expect(await codeOf(send("POST", "/tasks", todo({ caseId: id, clientId: "" })))).toBe("INVALID_REFERENCE")
    const taskId = await create("/tasks", todo({ caseId: id }))
    const moved = { ...todo({ caseId: id, clientId: other }), changeNote: "" }
    expect(await codeOf(send("PATCH", `/tasks/${taskId}`, moved))).toBe("INVALID_REFERENCE")
    expect((await send("PATCH", `/tasks/${taskId}`, { ...moved, caseId: "" })).status).toBe(200)
    expect((await historyOf(id)).at(-1)).toBe("task-removed Wiedervorlage: Akte prüfen")

    const documentId = await create("/documents/generate", letter({ clientId, caseId: id }))
    const values = { title: "Klage", category: "pleading", clientId: other, caseId: id }
    expect(await codeOf(send("PATCH", `/documents/${documentId}`, values))).toBe("INVALID_REFERENCE")
  })

  test("existing documents are linked and taken out", async () => {
    const id = await addCase()
    const other = await addClient("Neu")
    const own = await create("/documents/generate", letter({ title: "Eigenes", clientId }))
    const loose = await create("/documents/generate", letter({ title: "Posteingang" }))
    const foreign = await create("/documents/generate", letter({ title: "Fremdes", clientId: other }))
    const documents = async (query: string) =>
      (await (await send("GET", `/documents?${query}`)).json()).documents
        .map(({ title }: { title: string }) => title)
        .sort()
    expect(await documents(`availableFor=${id}`)).toEqual(["Eigenes", "Posteingang"])

    const link = (documentId: string, caseId = id) =>
      send("PUT", `/documents/${documentId}/case`, { caseId })
    expect((await link(own)).status).toBe(200)
    expect((await link(loose)).status).toBe(200)
    expect(await codeOf(link(foreign))).toBe("INVALID_REFERENCE")
    expect(await documents(`caseId=${id}`)).toEqual(["Eigenes", "Posteingang"])
    // It came without a client and now belongs to the one of the case.
    expect(await documents(`clientId=${clientId}`)).toEqual(["Eigenes", "Posteingang"])

    expect((await link(own, "")).status).toBe(200)
    expect(await documents(`caseId=${id}`)).toEqual(["Posteingang"])
    expect((await historyOf(id)).slice(1)).toEqual([
      "document-added Eigenes",
      "document-added Posteingang",
      "document-removed Eigenes",
    ])
  })

  test("templates use the case's own opponents and court", async () => {
    const opposed = await addClient("Vogt", ["Aus anderer Sache"])
    const id = await addCase({ clientId: opposed })
    const content = "{{akte.zeichen}} {{akte.bezeichnung}} {{gegner}} {{akte.gerichtszeichen}}"
    const fill = async (caseId = id) =>
      (await (await send("POST", "/document-templates/fill", { content, clientId: opposed, caseId })).json()).content
    expect(await fill()).toBe(`1/${year} Schmidt ./. Nordbau {{gegner}} {{akte.gerichtszeichen}}`)
    await send("POST", `/cases/${id}/parties`, { ...emptyParty, name: "Nordbau" })
    await send("POST", `/cases/${id}/parties`, { ...emptyParty, role: "court", name: "ArbG", reference: "4 Ca 1/26" })
    expect(await fill()).toBe(`1/${year} Schmidt ./. Nordbau Nordbau 4 Ca 1/26`)
    expect(await fill("")).toContain("Aus anderer Sache")
  })
})

test("cases appear in the client's log and export, and go with the client", async () => {
  const id = await addCase({ opponents: ["Nordbau"] })
  await send("POST", `/cases/${id}/notes`, { content: "Termin besprochen" })
  const activity = await (await send("GET", `/clients/${clientId}/activity`)).json()
  expect(activity.map(({ action }: { action: string }) => action)).toContain("case-added")
  const { data } = await (await send("POST", `/clients/${clientId}/export`)).json()
  expect(data.Akten).toMatchObject([
    { Aktenzeichen: `1/${year}`, Sachgebiet: "Arbeitsrecht", Notizen: [{ Inhalt: "Termin besprochen" }] },
  ])
  // Other people's data stays out.
  expect(JSON.stringify(data.Akten[0])).not.toContain('"Nordbau"')
  await db.delete(client).where(eq(client.id, clientId))
  expect(await db.$count(caseLog)).toBe(0)
})
