import { beforeEach, describe, expect, test } from "bun:test"
import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import { createTeamApi } from "@/features/team/api"
import { getInvitation } from "@/features/team/lib/get-invitation"
import type { Team } from "@/features/team/types/team"
import type { Database } from "@/lib/db"
import { invitation, member, user } from "@/lib/db/schema"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"

const baseURL = "http://localhost:3000"
const secret = "test-secret-with-at-least-32-characters"
const password = "sicheres-passwort"

let db: Database
let app: { handle: (request: Request) => Promise<Response> }

beforeEach(async () => {
  clearSentEmails()
  db = await createTestDb()
  const auth = createAuth({ db, secret, baseURL })
  app = new Elysia({ prefix: "/api" })
    .use(createAuthApi(() => auth))
    .use(createTeamApi(() => ({ auth, db })))
})

const send = (method: string, path: string, cookie = "", body?: object) =>
  app.handle(
    new Request(`${baseURL}/api${path}`, {
      method,
      headers: {
        origin: baseURL,
        cookie,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body && JSON.stringify(body),
    })
  )
const cookieOf = (response: Response) =>
  response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ")
const linkIn = (text: string) => new URL(text.match(/http:\/\/localhost:3000\S+/)![0])
const lastEmail = () => sentEmails[sentEmails.length - 1]
const codeOf = async (response: Response) => (await response.json()).code

const login = async (email: string) =>
  cookieOf(await send("POST", "/auth/sign-in/email", "", { email, password }))

/** Founds a Kanzlei and returns its owner's cookie. */
async function found(email: string, organizationName = "Kanzlei Westend") {
  await send("POST", "/auth/sign-up/email", "", { organizationName, name: "Julia Meyer", email, password })
  return cookieOf(await app.handle(new Request(linkIn(lastEmail().text))))
}

const invite = (cookie: string, email: string, isAdmin = false, position = "trainee") =>
  send("POST", "/team/invitations", cookie, { email, position, isAdmin })

const joinBody = (email: string, link: URL) => ({
  email,
  name: "Lukas Weber",
  password,
  invitationId: link.searchParams.get("id"),
  invitationToken: link.searchParams.get("token"),
})

/** Invites someone who then creates an account; returns their cookie. */
async function join(cookie: string, email: string, isAdmin = false) {
  await invite(cookie, email, isAdmin)
  await send("POST", "/auth/sign-up/email", "", joinBody(email, linkIn(lastEmail().text)))
  return login(email)
}

const team = async (cookie: string): Promise<Team> =>
  (await send("GET", "/team", cookie)).json()
const memberId = async (cookie: string, email: string) =>
  (await team(cookie)).members.find((row) => row.email === email)!.id

const owner = "julia@advoc8.test"
const lukas = "lukas@advoc8.test"
const anna = "anna@advoc8.test"

describe("invitations", () => {
  test("are emailed and turn into a verified member", async () => {
    const cookie = await found(owner)
    expect((await invite(cookie, lukas)).status).toBe(200)
    expect(lastEmail()).toMatchObject({
      to: [lukas],
      category: "invitation",
      subject: "Einladung zu Kanzlei Westend",
    })
    expect(lastEmail().text).toContain("Referendar")
    expect((await team(cookie)).invitations).toMatchObject([
      { email: lukas, position: "trainee", isAdmin: false, expired: false },
    ])

    const before = sentEmails.length
    const response = await send(
      "POST",
      "/auth/sign-up/email",
      "",
      joinBody(lukas, linkIn(lastEmail().text))
    )
    expect(response.status).toBe(200)
    expect(sentEmails).toHaveLength(before) // no second confirmation
    expect(await login(lukas)).not.toBe("")

    const { members, invitations } = await team(cookie)
    expect(invitations).toEqual([])
    expect(members).toMatchObject([
      { email: owner, position: "lawyer", isOwner: true, isAdmin: false, isSelf: true },
      { email: lukas, position: "trainee", isOwner: false, isAdmin: false, isSelf: false },
    ])
  })

  test("need the token from the email, the right address and work once", async () => {
    const cookie = await found(owner)
    await invite(cookie, lukas)
    const body = joinBody(lukas, linkIn(lastEmail().text))
    const signUp = (changes: object) =>
      send("POST", "/auth/sign-up/email", "", { ...body, ...changes })

    for (const changes of [{ invitationToken: "falsch" }, { email: anna }]) {
      const response = await signUp(changes)
      expect(response.status).toBe(400)
      expect(await codeOf(response)).toBe("INVITATION_NOT_FOUND")
    }
    expect(await db.$count(user)).toBe(1)

    await signUp({})
    expect((await signUp({ email: anna })).status).toBe(400)
    expect(await db.$count(user)).toBe(2)
  })

  test("can't be used after they expired or were withdrawn", async () => {
    const cookie = await found(owner)
    await invite(cookie, lukas)
    const link = linkIn(lastEmail().text)
    const { id } = (await team(cookie)).invitations[0]

    await db.update(invitation).set({ expiresAt: new Date(0) })
    expect((await send("POST", "/auth/sign-up/email", "", joinBody(lukas, link))).status).toBe(400)
    expect((await team(cookie)).invitations[0].expired).toBe(true)

    // Sending it again replaces the expired one.
    expect((await send("POST", `/team/invitations/${id}/resend`, cookie)).status).toBe(200)
    const [renewed, ...others] = (await team(cookie)).invitations
    expect(others).toEqual([])
    expect(renewed).toMatchObject({ email: lukas, position: "trainee", expired: false })

    const newLink = linkIn(lastEmail().text)
    expect((await send("DELETE", `/team/invitations/${renewed.id}`, cookie)).status).toBe(200)
    expect((await send("POST", "/auth/sign-up/email", "", joinBody(lukas, newLink))).status).toBe(400)
  })

  test("are sent again with the same link while valid", async () => {
    const cookie = await found(owner)
    await invite(cookie, lukas)
    const first = lastEmail()
    const { id } = (await team(cookie)).invitations[0]
    expect((await send("POST", `/team/invitations/${id}/resend`, cookie)).status).toBe(200)
    expect(lastEmail()).not.toBe(first)
    expect(linkIn(lastEmail().text).href).toBe(linkIn(first.text).href)
    expect((await team(cookie)).invitations).toHaveLength(1)
  })

  test("are refused for members and people already invited", async () => {
    const cookie = await found(owner)
    await invite(cookie, lukas)
    const again = await invite(cookie, lukas)
    expect(again.status).toBe(409)
    expect(await codeOf(again)).toBe("ALREADY_INVITED")
    expect(await codeOf(await invite(cookie, owner))).toBe("ALREADY_MEMBER")
  })

  test("reject unknown positions", async () => {
    const cookie = await found(owner)
    expect((await invite(cookie, lukas, false, "partner")).status).toBe(422)
  })

  test("reveal details only with the token", async () => {
    const cookie = await found(owner)
    await invite(cookie, lukas)
    const link = linkIn(lastEmail().text)
    const id = link.searchParams.get("id")
    expect(await getInvitation(db, secret, id, "falsch")).toBeNull()
    expect(await getInvitation(db, secret, id, undefined)).toBeNull()
    expect(await getInvitation(db, secret, id, link.searchParams.get("token"))).toMatchObject({
      email: lukas,
      organizationName: "Kanzlei Westend",
      inviterName: "Julia Meyer",
      account: "none",
    })
  })

  test("let a removed member return with their account", async () => {
    const cookie = await found(owner)
    const oldCookie = await join(cookie, lukas)
    await send("DELETE", `/team/members/${await memberId(cookie, lukas)}`, cookie)
    expect(await (await send("GET", "/auth/get-session", oldCookie)).json()).toBeNull()

    await invite(cookie, lukas, true)
    const invitationId = linkIn(lastEmail().text).searchParams.get("id")
    const lukasCookie = await login(lukas)
    const accepted = await send("POST", "/auth/organization/accept-invitation", lukasCookie, {
      invitationId,
    })
    expect(accepted.status).toBe(200)
    expect((await team(lukasCookie)).members).toMatchObject([
      { email: owner },
      { email: lukas, position: "trainee", isAdmin: true, isSelf: true },
    ])
  })

  test("don't move someone out of another Kanzlei", async () => {
    const cookie = await found(owner)
    const annaCookie = await found(anna, "Kanzlei Nord")
    await invite(cookie, anna)
    const invitationId = linkIn(lastEmail().text).searchParams.get("id")
    const response = await send("POST", "/auth/organization/accept-invitation", annaCookie, {
      invitationId,
    })
    expect(response.status).toBe(400)
    expect(await codeOf(response)).toBe("ALREADY_IN_ORGANIZATION")
    expect((await team(cookie)).members).toHaveLength(1)
  })
})

describe("permissions", () => {
  test("admins manage the team, other members and visitors don't", async () => {
    const cookie = await found(owner)
    const adminCookie = await join(cookie, lukas, true)
    const memberCookie = await join(cookie, anna)

    expect((await team(adminCookie)).members).toHaveLength(3)
    expect((await invite(adminCookie, "neu@advoc8.test")).status).toBe(200)

    const id = await memberId(cookie, lukas)
    const body = { position: "lawyer", isAdmin: true }
    for (const [visitor, status] of [[memberCookie, 403], ["", 401]] as const) {
      expect((await send("GET", "/team", visitor)).status).toBe(status)
      expect((await invite(visitor, "x@advoc8.test")).status).toBe(status)
      expect((await send("PATCH", `/team/members/${id}`, visitor, body)).status).toBe(status)
      expect((await send("DELETE", `/team/members/${id}`, visitor)).status).toBe(status)
    }
  })

  test("position and admin rights can be changed and take effect", async () => {
    const cookie = await found(owner)
    const lukasCookie = await join(cookie, lukas)
    const id = await memberId(cookie, lukas)
    const change = (isAdmin: boolean) =>
      send("PATCH", `/team/members/${id}`, cookie, { position: "employee", isAdmin })

    expect((await change(true)).status).toBe(200)
    expect((await team(lukasCookie)).members[1]).toMatchObject({
      position: "employee",
      isAdmin: true,
    })
    const session = await (await send("GET", "/auth/get-session", lukasCookie)).json()
    expect(session.user.isAdmin).toBe(true)

    await change(false)
    expect((await send("GET", "/team", lukasCookie)).status).toBe(403)
  })

  test("protect the owner and the own account", async () => {
    const cookie = await found(owner)
    const adminCookie = await join(cookie, lukas, true)
    const ownerId = await memberId(cookie, owner)
    const adminId = await memberId(cookie, lukas)
    const body = { position: "employee", isAdmin: false }

    expect(await codeOf(await send("PATCH", `/team/members/${ownerId}`, adminCookie, body))).toBe("OWNER_PROTECTED")
    expect(await codeOf(await send("DELETE", `/team/members/${ownerId}`, adminCookie))).toBe("OWNER_PROTECTED")
    expect(await codeOf(await send("PATCH", `/team/members/${adminId}`, adminCookie, body))).toBe("OWN_ACCOUNT")
    expect(await codeOf(await send("DELETE", `/team/members/${adminId}`, adminCookie))).toBe("OWN_ACCOUNT")

    // Owners may still correct their own position.
    expect((await send("PATCH", `/team/members/${ownerId}`, cookie, body)).status).toBe(200)
    expect((await team(cookie)).members[0]).toMatchObject({ isOwner: true, position: "employee" })
  })

  test("end at the own Kanzlei", async () => {
    const cookie = await found(owner)
    await join(cookie, lukas)
    await invite(cookie, "offen@advoc8.test")
    const id = await memberId(cookie, lukas)
    const invitationId = (await team(cookie)).invitations[0].id

    const stranger = await found(anna, "Kanzlei Nord")
    const body = { position: "lawyer", isAdmin: true }
    expect((await send("PATCH", `/team/members/${id}`, stranger, body)).status).toBe(404)
    expect((await send("DELETE", `/team/members/${id}`, stranger)).status).toBe(404)
    expect((await send("DELETE", `/team/invitations/${invitationId}`, stranger)).status).toBe(404)
    expect((await send("POST", `/team/invitations/${invitationId}/resend`, stranger)).status).toBe(404)
  })

  test("isAdmin alone, without the role in this Kanzlei, is not enough", async () => {
    const cookie = await found(owner)
    const lukasCookie = await join(cookie, lukas)
    await db.update(user).set({ isAdmin: true }).where(eq(user.email, lukas))
    expect((await send("GET", "/team", lukasCookie)).status).toBe(403)
  })

  test("users can't make themselves admin", async () => {
    const cookie = await found(owner)
    const lukasCookie = await join(cookie, lukas)
    await send("POST", "/auth/update-user", lukasCookie, { name: "Lukas", isAdmin: true })
    await send("POST", "/auth/sign-up/email", "", {
      organizationName: "Kanzlei Nord",
      name: "Anna",
      email: anna,
      password,
      isAdmin: true,
    })
    expect(await db.$count(user, eq(user.isAdmin, true))).toBe(0)
  })

  test("Better Auth's own team routes are closed", async () => {
    const cookie = await found(owner)
    await join(cookie, lukas)
    const [{ organizationId }] = await db.select().from(member).limit(1)
    for (const [method, path, body] of [
      ["GET", "/auth/organization/list-invitations"],
      ["GET", "/auth/organization/get-full-organization"],
      ["POST", "/auth/organization/create", { name: "X", slug: "x" }],
      ["POST", "/auth/organization/delete", { organizationId }],
      ["POST", "/auth/organization/invite-member", { email: anna, role: "owner" }],
      ["POST", "/auth/organization/update-member-role", { memberId: "x", role: "owner" }],
    ] as const) {
      expect((await send(method, path, cookie, body)).status).toBe(404)
    }
  })
})

test("a taken address gets the same signup answer as a free one", async () => {
  const keys = async (email: string) => {
    const response = await send("POST", "/auth/sign-up/email", "", {
      organizationName: "Kanzlei",
      name: "Julia",
      email,
      password,
    })
    return Object.keys((await response.json()).user).sort()
  }
  expect(await keys(owner)).toEqual(await keys(owner))
})
