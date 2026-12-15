import { beforeEach, describe, expect, test } from "bun:test"
import { Elysia } from "elysia"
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
import { createVersionApi } from "@/features/versions/api"
import type { Version } from "@/features/versions/types/version"
import { addDays } from "@/lib/day"
import type { Database } from "@/lib/db"
import { recordVersion } from "@/lib/db/schema"
import { formatDate } from "@/lib/format-date"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"

const baseURL = "http://localhost:3000"
const secret = "test-secret-with-at-least-32-characters"
const password = "sicheres-passwort"
const today = getToday()

let db: Database
let app: { handle: (request: Request) => Promise<Response> }
let cookie: string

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
    .use(createTaskApi(deps))
    .use(createVersionApi(deps))
  cookie = await found("julia@advoc8.test")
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

async function ok(method: string, path: string, body?: object, as = cookie) {
  const response = await send(method, path, body, as)
  expect(response.status).toBe(200)
  return response.json()
}
const list = async (query = "", as = cookie): Promise<Version[]> =>
  (await ok("GET", `/versions?${query}`, undefined, as)).versions
const versionsOf = (entityId: string) => list(`entityId=${entityId}`)
/** The newest version as `field: before → after`. */
const lastOf = async (entityId: string) => {
  const [{ action, changes }] = await versionsOf(entityId)
  return [action, ...changes.map(({ field, before, after }) => `${field}: ${before} → ${after}`)]
}

const anna = { ...emptyClient, firstName: "Anna", lastName: "Schmidt" }
const addClient = async (more: object = {}): Promise<string> =>
  (await ok("POST", "/clients", { ...anna, opponents: [], ...more })).id
const caseData = {
  title: "Kündigung",
  area: "labor",
  description: "",
  responsibleUserId: "",
  openedOn: today,
}
const addCase = async (clientId: string, opponents: string[] = []): Promise<string> =>
  (await ok("POST", "/cases", { ...caseData, clientId, opponents })).id
const letter = { title: "Klage", category: "pleading", clientId: "", caseId: "" }
const addLetter = async (more: object = {}): Promise<string> =>
  (await ok("POST", "/documents/generate", { ...letter, content: "Text", format: "pdf", ...more })).id

describe("clients", () => {
  test("show who changed what and when", async () => {
    const start = Date.now()
    const id = await addClient({ city: "Berlin" })
    const lukas = await joinTeam()
    await ok("PATCH", `/clients/${id}`, { ...anna, city: "Bonn", phone: "0228 1" }, lukas)
    const [changed, created] = await versionsOf(id)
    expect(changed).toMatchObject({
      entity: "client",
      number: 2,
      title: "Anna Schmidt",
      action: "updated",
      userName: "Lukas Weber",
      isDeleted: false,
      changes: [
        { field: "phone", before: null, after: "0228 1" },
        { field: "city", before: "Berlin", after: "Bonn" },
      ],
    })
    expect(changed.createdAt).toBeGreaterThanOrEqual(start)
    expect(created).toMatchObject({ number: 1, action: "created", userName: "Julia Meyer" })
    expect(created.changes).toContainEqual({ field: "lastName", before: null, after: "Schmidt" })
    expect(created.changes.every(({ before }) => before === null)).toBe(true)
  })

  test("save nothing when nothing has changed or the change fails", async () => {
    const id = await addClient()
    await ok("PATCH", `/clients/${id}`, anna)
    await send("POST", `/clients/${id}/status`, { status: "ended", endedOn: today })
    await send("PATCH", `/clients/${id}`, { ...anna, lastName: "" })
    expect(await versionsOf(id)).toHaveLength(1)
  })

  test("include contacts, opponents and entries, also deleted ones", async () => {
    const id = await addClient()
    const contact = { name: "Max", role: "relative", email: "", phone: "030 1", notes: "" }
    await ok("POST", `/clients/${id}/contacts`, contact)
    expect(await lastOf(id)).toEqual([
      "updated",
      "contacts: null → Angehörige Person: Max, 030 1",
    ])
    const [{ id: contactId }] = (await ok("GET", `/clients/${id}`)).contacts
    await ok("PATCH", `/clients/${id}/contacts/${contactId}`, { ...contact, phone: "030 2" })
    await ok("DELETE", `/clients/${id}/contacts/${contactId}`)
    expect(await lastOf(id)).toEqual([
      "updated",
      "contacts: Angehörige Person: Max, 030 2 → null",
    ])
    await ok("POST", `/clients/${id}/opponents`, { name: "Nordbau", note: "" })
    expect(await lastOf(id)).toEqual(["updated", "opponents: null → Nordbau"])
    expect(await versionsOf(id)).toHaveLength(5)
  })
})

test("cases cover details, status, parties and notes", async () => {
  const clientId = await addClient()
  const id = await addCase(clientId, ["Nordbau"])
  expect((await versionsOf(id)).map(({ number, action }) => [number, action])).toEqual([[1, "created"]])
  await ok("PATCH", `/cases/${id}`, { ...caseData, area: "tenancy" })
  expect(await lastOf(id)).toEqual([
    "updated",
    "area: Arbeitsrecht → Miet- und Wohnungseigentumsrecht",
  ])
  await ok("POST", `/cases/${id}/notes`, { content: "Vertraulich" })
  const [{ id: noteId }] = (await ok("GET", `/cases/${id}`)).notes
  await ok("DELETE", `/cases/${id}/notes/${noteId}`)
  expect(await lastOf(id)).toEqual(["updated", "notes: Julia Meyer: Vertraulich → null"])
  const [{ id: partyId }] = (await ok("GET", `/cases/${id}`)).parties
  await ok("DELETE", `/cases/${id}/parties/${partyId}`)
  expect(await lastOf(id)).toEqual(["updated", "parties: Gegenseite: Nordbau → null"])
  await ok("POST", `/cases/${id}/status`, { status: "dormant", note: "" })
  expect(await lastOf(id)).toEqual(["updated", "status: Laufend → Ruhend"])
})

test("a new opponent's conflict appears in the versions of the client", async () => {
  await addClient({ lastName: "Nordmann" })
  const clientId = await addClient()
  await addCase(clientId, ["Anna Nordmann"])
  expect(await lastOf(clientId)).toEqual([
    "updated",
    "conflictStatus: Kein Konflikt → Prüfung offen",
  ])
})

test("tasks cover dates, completion and reopening", async () => {
  const clientId = await addClient()
  const [old, next] = [addDays(today, 7), addDays(today, 9)]
  const values = { ...emptyTask, title: "Anrufen", clientId, dueOn: old }
  const { id } = await ok("POST", "/tasks", values)
  await ok("PATCH", `/tasks/${id}`, { ...values, dueOn: next, changeNote: "" })
  expect(await lastOf(id)).toEqual(["updated", `dueOn: ${formatDate(old)} → ${formatDate(next)}`])
  await ok("POST", `/tasks/${id}/close`, { status: "cancelled", note: "Erledigt sich" })
  const closed = await lastOf(id)
  expect(closed).toContain("status: Offen → Gestrichen")
  expect(closed).toContain("closingNote: null → Erledigt sich")
  await ok("POST", `/tasks/${id}/reopen`)
  expect(await lastOf(id)).toContain("status: Gestrichen → Offen")
  expect(await versionsOf(id)).toHaveLength(4)
})

describe("documents", () => {
  test("keep their versions after they were deleted", async () => {
    const clientId = await addClient()
    const id = await addLetter({ clientId })
    await ok("PATCH", `/documents/${id}`, { ...letter, clientId, title: "Klageschrift" })
    expect(await lastOf(id)).toEqual(["updated", "title: Klage → Klageschrift"])
    await ok("POST", `/documents/${id}/share`, { version: 1, notify: false })
    expect(await lastOf(id)).toEqual(["updated", "shared: null → Dateiversion 1"])
    await ok("DELETE", `/documents/${id}`)
    const [deleted] = await list("entity=document&action=deleted")
    expect(deleted).toMatchObject({ entityId: id, number: 4, title: "Klageschrift", isDeleted: true })
    expect(deleted.changes).toContainEqual({
      field: "file",
      before: "Dateiversion 1, Klage.pdf",
      after: null,
    })
    expect(deleted.changes.every(({ after }) => after === null)).toBe(true)
  })

  test("take their versions along to another client, without names", async () => {
    const [from, to] = [await addClient(), await addClient({ lastName: "Weber" })]
    const id = await addLetter({ clientId: from })
    await ok("PATCH", `/documents/${id}`, { ...letter, clientId: to })
    expect(await lastOf(id)).toEqual(["updated", "client: Nr. 1 → Nr. 2"])
    await ok("DELETE", `/clients/${from}`)
    expect(await versionsOf(id)).toHaveLength(2)
    expect(JSON.stringify(await db.select().from(recordVersion))).not.toContain("Schmidt")
  })
})

test("deleting a client deletes all versions of its records", async () => {
  const clientId = await addClient()
  await addCase(clientId)
  await ok("DELETE", `/documents/${await addLetter({ clientId })}`)
  await ok("POST", "/tasks", { ...emptyTask, title: "Anrufen", clientId, dueOn: today })
  expect(await db.$count(recordVersion)).toBe(5)
  await ok("DELETE", `/clients/${clientId}`)
  expect(await db.$count(recordVersion)).toBe(0)
})

test("the export holds old values, but no opponents", async () => {
  const clientId = await addClient({ city: "Berlin", opponents: ["Nordbau"] })
  await ok("PATCH", `/clients/${clientId}`, { ...anna, city: "Bonn" })
  await addCase(clientId, ["Südbau"])
  const { data } = await ok("POST", `/clients/${clientId}/export`)
  expect(data.Änderungen.at(1)).toMatchObject({
    Bereich: "Mandant",
    Aktion: "Geändert",
    Person: "Julia Meyer",
    Änderungen: [{ Feld: "Ort", Vorher: "Berlin", Nachher: "Bonn" }],
  })
  expect(JSON.stringify(data)).not.toMatch(/Nordbau|Südbau/)
})

test("lists page by page", async () => {
  const clientId = await addClient()
  for (let index = 0; index < 51; index++) {
    await ok("PATCH", `/clients/${clientId}`, { ...anna, city: `Ort ${index}` })
  }
  const first = await ok("GET", "/versions")
  expect(first.versions).toHaveLength(50)
  expect(first.hasMore).toBe(true)
  const second = await ok("GET", `/versions?before=${first.versions.at(-1).id}`)
  expect(second.versions.map(({ number }: Version) => number)).toEqual([2, 1])
  expect(second.hasMore).toBe(false)
}, 30_000)

test("are closed to other Kanzleien and strangers", async () => {
  const clientId = await addClient()
  const eva = await found("eva@advoc8.test", "Kanzlei Ost")
  expect(await list("", eva)).toEqual([])
  expect(await list(`entityId=${clientId}`, eva)).toEqual([])
  expect((await send("GET", "/versions", undefined, "")).status).toBe(401)
  expect((await send("GET", "/versions?entity=invoice")).status).toBe(422)
})
