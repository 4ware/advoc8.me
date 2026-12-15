import { beforeEach, describe, expect, test } from "bun:test"
import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import { createClientApi } from "@/features/clients/api"
import { getToday } from "@/features/clients/lib/retention"
import {
  emptyClient,
  type Activity,
  type ClientDetail,
  type ConflictMatch,
} from "@/features/clients/types/client"
import { createPortalApi } from "@/features/portal/api"
import type { PortalClient } from "@/features/portal/types/portal"
import { createTeamApi } from "@/features/team/api"
import type { Database } from "@/lib/db"
import {
  client,
  clientAuditLog,
  clientCommunication,
  clientConflictCheck,
  clientPortalAccess,
  user,
} from "@/lib/db/schema"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"

const baseURL = "http://localhost:3000"
const secret = "test-secret-with-at-least-32-characters"
const password = "sicheres-passwort"
const owner = "julia@advoc8.test"
const anna = "anna@advoc8.test"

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
    .use(createPortalApi(deps))
  cookie = await found(owner)
})

const send = (method: string, path: string, as = "", body?: object) =>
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
const lastEmail = () => sentEmails[sentEmails.length - 1]
const linkIn = (text: string) => new URL(text.match(/http:\/\/localhost:3000\S+/)![0])
const codeOf = async (response: Response) => (await response.json()).code
const login = async (email: string) =>
  cookieOf(await send("POST", "/auth/sign-in/email", "", { email, password }))

async function found(email: string, organizationName = "Kanzlei Westend") {
  await send("POST", "/auth/sign-up/email", "", { organizationName, name: "Julia Meyer", email, password })
  return cookieOf(await app.handle(new Request(linkIn(lastEmail().text))))
}

async function joinTeam(email: string) {
  await send("POST", "/team/invitations", cookie, { email, position: "trainee", isAdmin: false })
  const link = linkIn(lastEmail().text)
  await send("POST", "/auth/sign-up/email", "", {
    email,
    name: "Lukas Weber",
    password,
    invitationId: link.searchParams.get("id"),
    invitationToken: link.searchParams.get("token"),
  })
  return login(email)
}

const person = (firstName: string, lastName: string, more: object = {}) => ({
  ...emptyClient,
  firstName,
  lastName,
  opponents: [],
  ...more,
})
async function create(values: object, as = cookie): Promise<string> {
  const response = await send("POST", "/clients", as, values)
  expect(response.status).toBe(200)
  return (await response.json()).id
}
const read = async (id: string, as = cookie): Promise<ClientDetail> =>
  (await send("GET", `/clients/${id}`, as)).json()
const inputOf = async (id: string) => (await read(id)).data

const entry = (more: object = {}) => ({
  channel: "phone",
  direction: "inbound",
  occurredOn: getToday(),
  contactId: "",
  subject: "Rückfrage",
  content: "Vertraulich",
  visibleToClient: false,
  ...more,
})

describe("master data", () => {
  test("is created, changed and numbered", async () => {
    const [{ id: userId }] = await db.select().from(user)
    const id = await create(
      person("Anna", "Schmidt", { birthDate: "1980-05-01", responsibleUserId: userId })
    )
    expect(await read(id)).toMatchObject({
      number: 1,
      name: "Anna Schmidt",
      status: "prospect",
      conflictStatus: "clear",
      data: { birthDate: "1980-05-01", responsibleUserId: userId },
    })
    const input = { ...(await inputOf(id)), type: "company", companyName: "Schmidt GmbH" }
    expect((await send("PATCH", `/clients/${id}`, cookie, input)).status).toBe(200)
    // The personal fields of a company aren't kept.
    expect(await read(id)).toMatchObject({
      name: "Schmidt GmbH",
      data: { firstName: "", lastName: "", birthDate: "", companyName: "Schmidt GmbH" },
    })
    expect((await read(await create(person("Ben", "Koch")))).number).toBe(2)
  })

  test("needs a name, valid dates and a responsible colleague of the Kanzlei", async () => {
    expect((await send("POST", "/clients", cookie, person("Anna", " "))).status).toBe(422)
    const wrongDate = person("Anna", "Schmidt", { birthDate: "1980-02-31" })
    expect((await send("POST", "/clients", cookie, wrongDate)).status).toBe(422)
    const stranger = person("Anna", "Schmidt", { responsibleUserId: "someone" })
    expect(await codeOf(await send("POST", "/clients", cookie, stranger))).toBe("INVALID_REFERENCE")
    expect(await db.$count(client)).toBe(0)
  })

  test("numbers stay unique when clients are added at once", async () => {
    await Promise.all(["A", "B", "C"].map((name) => create(person(name, `Nachname${name}`))))
    const rows = await db.select({ number: client.number }).from(client)
    expect(rows.map(({ number }) => number).sort()).toEqual([1, 2, 3])
  })

  test("can be searched and filtered", async () => {
    await create(person("Anna", "Schmidt", { city: "Berlin" }))
    await create(person("Ben", "Koch"))
    const search = async (query: string) =>
      (await (await send("GET", `/clients?${query}`, cookie)).json()).clients.map(
        ({ name }: { name: string }) => name
      )
    expect(await search("")).toEqual(["Anna Schmidt", "Ben Koch"])
    expect(await search("search=schmi")).toEqual(["Anna Schmidt"])
    expect(await search("search=berlin")).toEqual(["Anna Schmidt"])
    expect(await search("search=2")).toEqual(["Ben Koch"])
    // Wildcards are ordinary characters.
    expect(await search("search=%25")).toEqual([])
    expect(await search("filter=active")).toEqual([])
    expect((await send("GET", "/clients?filter=unknown", cookie)).status).toBe(422)
  })
})

describe("records", () => {
  test("contacts are added, changed and deleted", async () => {
    const id = await create(person("Anna", "Schmidt"))
    const contact = { name: "Tom Schmidt", role: "relative", email: "", phone: "030 1", notes: "" }
    await send("POST", `/clients/${id}/contacts`, cookie, contact)
    const [{ id: contactId }] = (await read(id)).contacts
    await send("PATCH", `/clients/${id}/contacts/${contactId}`, cookie, { ...contact, phone: "030 2" })
    expect((await read(id)).contacts).toEqual([{ ...contact, role: "relative", id: contactId, phone: "030 2" }])
    await send("DELETE", `/clients/${id}/contacts/${contactId}`, cookie)
    expect((await read(id)).contacts).toEqual([])
    expect((await send("DELETE", `/clients/${id}/contacts/${contactId}`, cookie)).status).toBe(404)
  })

  test("the history is kept in order and refuses wrong references", async () => {
    const id = await create(person("Anna", "Schmidt"))
    const other = await create(person("Ben", "Koch"))
    await send("POST", `/clients/${other}/contacts`, cookie, {
      name: "Eva Koch", role: "contact", email: "", phone: "", notes: "",
    })
    const contactId = (await read(other)).contacts[0].id
    const add = (more: object) => send("POST", `/clients/${id}/communications`, cookie, entry(more))

    expect((await add({})).status).toBe(200)
    expect((await add({ occurredOn: "2020-01-02", subject: "Früher" })).status).toBe(200)
    expect(await codeOf(await add({ occurredOn: "2999-01-01" }))).toBe("INVALID_DATE")
    expect(await codeOf(await add({ contactId }))).toBe("INVALID_REFERENCE")
    expect(await codeOf(await add({ channel: "portal" }))).toBe("NO_PORTAL_ACCESS")
    // Text that looks like a date stays text.
    await add({ occurredOn: "2019-01-02", subject: "2019-01-02" })
    expect((await read(id)).communications.map(({ subject }) => subject)).toEqual([
      "Rückfrage",
      "Früher",
      "2019-01-02",
    ])
  })

  test("colleagues delete only their own entries, managers all", async () => {
    const lukas = await joinTeam("lukas@advoc8.test")
    const id = await create(person("Anna", "Schmidt"))
    await send("POST", `/clients/${id}/communications`, cookie, entry())
    await send("POST", `/clients/${id}/communications`, lukas, entry({ subject: "Von Lukas" }))
    const entries = (await read(id, lukas)).communications
    const mine = entries.find(({ subject }) => subject === "Von Lukas")!
    const others = entries.find(({ subject }) => subject === "Rückfrage")!
    expect([mine.canDelete, others.canDelete]).toEqual([true, false])
    const remove = (entryId: string, as: string) =>
      send("DELETE", `/clients/${id}/communications/${entryId}`, as)
    expect(await codeOf(await remove(others.id, lukas))).toBe("PROTECTED_ENTRY")
    expect((await remove(mine.id, cookie)).status).toBe(200)
  })
})

describe("conflict check", () => {
  test("stops a mandate until someone decides", async () => {
    await create(person("Anna", "Schmidt", { opponents: ["Nordbau GmbH"] }))
    const company = { ...emptyClient, type: "company", companyName: "Nordbau", opponents: [] }
    const id = await create(company)
    const { conflictStatus, conflictCheck } = await read(id)
    expect(conflictStatus).toBe("review")
    expect(conflictCheck!.matches).toMatchObject([
      { matchedName: "Nordbau GmbH", matchedAs: "opponent", clientName: "Anna Schmidt", critical: true },
    ])

    const accept = () => send("POST", `/clients/${id}/status`, cookie, { status: "active" })
    const decide = (result: string, note: string) =>
      send("POST", `/clients/${id}/conflict-decision`, cookie, { result, note })
    expect(await codeOf(await accept())).toBe("CONFLICT_OPEN")
    expect((await decide("clear", " ")).status).toBe(422)
    await decide("conflict", "Gleiche Sache")
    expect(await codeOf(await accept())).toBe("CONFLICT_OPEN")
    await decide("clear", "Andere Firma")
    expect((await accept()).status).toBe(200)
    expect((await read(id)).conflictCheck).toMatchObject({
      status: "clear",
      note: "Andere Firma",
      decidedBy: "Julia Meyer",
    })
  })

  test("runs again for new opponents and new names", async () => {
    await create(person("Ben", "Koch"))
    const id = await create(person("Anna", "Schmidt"))
    await send("POST", `/clients/${id}/opponents`, cookie, { name: "Koch, Ben", note: "" })
    expect((await read(id)).conflictStatus).toBe("review")

    const other = await create(person("Eva", "Lang"))
    const input = { ...(await inputOf(other)), firstName: "Ben", lastName: "Koch" }
    await send("PATCH", `/clients/${other}`, cookie, input)
    expect((await read(other)).conflictStatus).toBe("review")
  })

  test("can be tried without saving and stays within the Kanzlei", async () => {
    await create(person("Anna", "Schmidt"))
    const search = async (as: string): Promise<ConflictMatch[]> =>
      (
        await send("POST", "/clients/conflicts/search", as, {
          clientName: "Neu",
          opponents: ["Anna Schmidt"],
        })
      ).json()
    expect(await search(cookie)).toHaveLength(1)
    expect(await search(await found("other@advoc8.test", "Kanzlei Nord"))).toEqual([])
    expect(await db.$count(clientConflictCheck)).toBe(1)
  })
})

describe("data protection", () => {
  test("keeps ended mandates for six years, then deletes everything", async () => {
    const id = await create(person("Anna", "Schmidt"))
    // Another client's check mentions her; that has to go as well.
    const other = await create(person("Ben", "Koch", { opponents: ["Anna Schmidt"] }))
    await send("POST", `/clients/${id}/communications`, cookie, entry())
    const status = (body: object) => send("POST", `/clients/${id}/status`, cookie, body)
    const remove = () => send("DELETE", `/clients/${id}`, cookie)

    expect(await codeOf(await status({ status: "ended", endedOn: getToday() }))).toBe("INVALID_STATUS")
    await status({ status: "active" })
    expect(await codeOf(await remove())).toBe("RETENTION_PERIOD")
    expect(await codeOf(await status({ status: "ended", endedOn: "2999-01-01" }))).toBe("INVALID_DATE")
    await status({ status: "ended", endedOn: getToday() })
    expect(await read(id)).toMatchObject({ status: "ended", deletable: false })
    expect(await codeOf(await remove())).toBe("RETENTION_PERIOD")

    await db.update(client).set({ endedOn: "2015-03-01" }).where(eq(client.id, id))
    const due = await (await send("GET", "/clients?filter=deletion-due", cookie)).json()
    expect(due.clients).toMatchObject([{ id, deletionDue: true }])
    expect((await remove()).status).toBe(200)

    expect((await send("GET", `/clients/${id}`, cookie)).status).toBe(404)
    expect(await db.$count(clientCommunication)).toBe(0)
    expect((await read(other)).conflictCheck!.matches).toEqual([])
    const log = await db.select().from(clientAuditLog).where(eq(clientAuditLog.clientId, id))
    expect(log.map(({ action }) => action)).toContain("deleted")
    expect(JSON.stringify(log)).not.toContain("Schmidt")
    // The number isn't given to someone else.
    expect((await read(await create(person("Neu", "Nachfolger")))).number).toBe(3)
  })

  test("exports the data without those of third parties", async () => {
    const id = await create(
      person("Anna", "Schmidt", { notes: "Interne Notiz", opponents: ["Gegner Eins"] })
    )
    await send("POST", `/clients/${id}/communications`, cookie, entry())
    const response = await send("POST", `/clients/${id}/export`, cookie)
    const { fileName, data } = await response.json()
    expect(fileName).toBe("datenauskunft-mandant-1.json")
    expect(data.Stammdaten).toMatchObject({ Nachname: "Schmidt", Notizen: "Interne Notiz" })
    expect(data.Kommunikation).toMatchObject([{ Betreff: "Rückfrage", Inhalt: "Vertraulich" }])
    expect(JSON.stringify(data)).not.toContain("Gegner Eins")
  })

  test("logs access, views once an hour", async () => {
    const id = await create(person("Anna", "Schmidt"))
    await read(id)
    await read(id)
    const activity: Activity = await (await send("GET", `/clients/${id}/activity`, cookie)).json()
    expect(activity.map(({ action }) => action).sort()).toEqual([
      "conflict-checked",
      "created",
      "viewed",
    ])
    expect(activity[0].userName).toBe("Julia Meyer")
  })
})

describe("permissions", () => {
  test("members work with clients, but only managers export, delete and see the log", async () => {
    const lukas = await joinTeam("lukas@advoc8.test")
    const id = await create(person("Anna", "Schmidt"), lukas)
    expect((await read(id, lukas)).canManage).toBe(false)
    for (const [method, path] of [
      ["DELETE", `/clients/${id}`],
      ["POST", `/clients/${id}/export`],
      ["GET", `/clients/${id}/activity`],
    ]) {
      expect((await send(method, path, lukas)).status).toBe(403)
    }
  })

  test("end at the own Kanzlei and need a login", async () => {
    const id = await create(person("Anna", "Schmidt"))
    await send("POST", `/clients/${id}/portal`, cookie, { email: anna })
    const accessId = (await read(id)).portalAccess[0].id
    const stranger = await found("other@advoc8.test", "Kanzlei Nord")
    const opponent = { name: "X Y", note: "" }
    const contact = { name: "X", role: "contact", email: "", phone: "", notes: "" }
    const requests: Array<[string, string, object?]> = [
      ["GET", ""],
      ["PATCH", "", person("Eva", "Lang")],
      ["DELETE", ""],
      ["POST", "/status", { status: "active" }],
      ["POST", "/export"],
      ["POST", "/contacts", contact],
      ["POST", "/communications", entry()],
      ["POST", "/opponents", opponent],
      ["POST", "/conflict-check"],
      ["POST", "/conflict-decision", { result: "clear", note: "ok" }],
      ["POST", "/portal", { email: "x@advoc8.test" }],
      ["POST", `/portal/${accessId}/resend`],
      ["DELETE", `/portal/${accessId}`],
    ]
    for (const [method, path, body] of requests) {
      expect((await send(method, `/clients/${id}${path}`, stranger, body)).status).toBe(404)
      expect((await send(method, `/clients/${id}${path}`, "", body)).status).toBe(401)
    }
    expect(await (await send("GET", `/clients/${id}/activity`, stranger)).json()).toEqual([])
    expect((await (await send("GET", "/clients", stranger)).json()).total).toBe(0)
  })
})

describe("portal", () => {
  const signUpBody = (email: string, link: URL) => ({
    email,
    name: "Anna Schmidt",
    password,
    portalAccessId: link.searchParams.get("id"),
    portalToken: link.searchParams.get("token"),
  })
  const acceptBody = (link: URL) => ({
    accessId: link.searchParams.get("id"),
    token: link.searchParams.get("token"),
  })
  const portalOf = async (as: string): Promise<PortalClient[]> =>
    (await send("GET", "/portal", as)).json()

  async function invite(id: string, email = anna) {
    const response = await send("POST", `/clients/${id}/portal`, cookie, { email })
    expect(response.status).toBe(200)
    return linkIn(lastEmail().text)
  }
  async function open(id: string) {
    const link = await invite(id)
    expect((await send("POST", "/auth/sign-up/email", "", signUpBody(anna, link))).status).toBe(200)
    const annaCookie = await login(anna)
    expect((await send("POST", "/portal/accept", annaCookie, acceptBody(link))).status).toBe(200)
    return annaCookie
  }

  test("shows clients only what was shared with them", async () => {
    const id = await create(person("Anna", "Schmidt", { notes: "Interne Notiz" }))
    const other = await create(person("Ben", "Koch"))
    const annaCookie = await open(id)
    await send("POST", `/clients/${id}/communications`, cookie, entry({ subject: "Intern" }))
    await send("POST", `/clients/${id}/communications`, cookie, entry({ channel: "note", subject: "Notiz", visibleToClient: true }))
    await send("POST", `/clients/${id}/communications`, cookie, entry({ subject: "Geteilt", visibleToClient: true }))
    await send("POST", `/clients/${other}/communications`, cookie, entry({ subject: "Fremd", visibleToClient: true }))

    const portal = await portalOf(annaCookie)
    expect(portal).toMatchObject([
      { clientId: id, organizationName: "Kanzlei Westend", communications: [{ subject: "Geteilt" }] },
    ])
    expect(JSON.stringify(portal)).not.toContain("Interne Notiz")

    const exported = JSON.stringify(await (await send("POST", `/portal/${id}/export`, annaCookie)).json())
    expect(exported).toContain("Geteilt")
    expect(exported).not.toMatch(/Intern|Notiz|Fremd/)

    // Portal users are no staff, and other clients don't exist for them.
    expect((await send("GET", `/clients/${id}`, annaCookie)).status).toBe(403)
    expect((await send("POST", `/portal/${other}/export`, annaCookie)).status).toBe(404)
    const message = { subject: "Hallo", content: "Text" }
    expect((await send("POST", `/portal/${other}/messages`, annaCookie, message)).status).toBe(404)
    expect((await send("GET", "/portal")).status).toBe(401)
  })

  test("carries messages both ways without their content in emails", async () => {
    const id = await create(person("Anna", "Schmidt"))
    const annaCookie = await open(id)
    const geheim = { subject: "Streng geheim", content: "Geheimer Inhalt" }

    await send("POST", `/clients/${id}/communications`, cookie, entry({ channel: "portal", ...geheim }))
    expect(lastEmail()).toMatchObject({ to: [anna], category: "portal-message" })
    expect(JSON.stringify(lastEmail())).not.toMatch(/geheim/i)

    await send("POST", `/portal/${id}/messages`, annaCookie, geheim)
    expect(lastEmail()).toMatchObject({ to: [owner], subject: "Neue Nachricht von Anna Schmidt" })
    expect(lastEmail().text).toContain(`/clients/${id}?tab=history`)
    expect(JSON.stringify(lastEmail())).not.toMatch(/geheim/i)

    const { communications } = await read(id)
    expect(communications).toMatchObject([
      { channel: "portal", direction: "inbound", authorName: "Anna Schmidt", canDelete: false },
      { channel: "portal", direction: "outbound", authorName: "Julia Meyer", canDelete: false },
    ])
    expect((await send("DELETE", `/clients/${id}/communications/${communications[0].id}`, cookie)).status).toBe(403)
  })

  test("accepts only the invited address with the emailed link, once and in time", async () => {
    const id = await create(person("Anna", "Schmidt"))
    const link = await invite(id)
    const signUp = (changes: object) =>
      send("POST", "/auth/sign-up/email", "", { ...signUpBody(anna, link), ...changes })
    for (const changes of [{ portalToken: "falsch" }, { email: "x@advoc8.test" }]) {
      expect(await codeOf(await signUp(changes))).toBe("INVITATION_NOT_FOUND")
    }
    expect(await db.$count(user)).toBe(1)
    // Another logged-in user can't take the access over.
    expect(await codeOf(await send("POST", "/portal/accept", cookie, acceptBody(link)))).toBe("INVITATION_INVALID")

    await db.update(clientPortalAccess).set({ expiresAt: new Date(0) })
    expect((await signUp({})).status).toBe(400)
    const accessId = (await read(id)).portalAccess[0].id
    await send("POST", `/clients/${id}/portal/${accessId}/resend`, cookie)
    await signUp({})
    const annaCookie = await login(anna)
    expect(await portalOf(annaCookie)).toEqual([])
    expect((await send("POST", "/portal/accept", annaCookie, acceptBody(link))).status).toBe(200)
    expect((await send("POST", "/portal/accept", annaCookie, acceptBody(link))).status).toBe(400)
    expect(await codeOf(await send("POST", `/clients/${id}/portal`, cookie, { email: "Anna@advoc8.test" }))).toBe("ALREADY_INVITED")
  })

  test("ends at once and removes accounts nobody needs", async () => {
    const id = await create(person("Anna", "Schmidt"))
    const second = await create(person("Anna", "Schmidt"))
    const annaCookie = await open(id)
    const link = await invite(second)
    await send("POST", "/portal/accept", annaCookie, acceptBody(link))
    expect(await portalOf(annaCookie)).toHaveLength(2)

    const revoke = async (clientId: string) =>
      send("DELETE", `/clients/${clientId}/portal/${(await read(clientId)).portalAccess[0].id}`, cookie)
    await revoke(id)
    expect(await portalOf(annaCookie)).toMatchObject([{ clientId: second }])
    await revoke(second)
    expect((await send("GET", "/portal", annaCookie)).status).toBe(401)
    expect(await db.$count(user)).toBe(1)
  })

  test("deleting a client deletes their account and name", async () => {
    const id = await create(person("Anna", "Schmidt"))
    await open(id)
    expect((await send("DELETE", `/clients/${id}`, cookie)).status).toBe(200)
    expect(await db.$count(user)).toBe(1)
    expect(JSON.stringify(await db.select().from(clientAuditLog))).not.toContain("Schmidt")
  })

  test("team members keep their account when they lose the portal", async () => {
    const id = await create(person("Julia", "Meyer"))
    const link = await invite(id, owner)
    await send("POST", "/portal/accept", cookie, acceptBody(link))
    expect((await send("DELETE", `/clients/${id}`, cookie)).status).toBe(200)
    expect((await send("GET", "/clients", cookie)).status).toBe(200)
  })
})
