import { beforeEach, describe, expect, test } from "bun:test"
import { sql } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import * as schema from "@/lib/db/schema"
import { createSeparateTestDb, createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"

const baseURL = "http://localhost:3000"
const signupBody = {
  organizationName: "Kanzlei Müller",
  name: "Julia Meyer",
  email: "julia@advoc8.test",
  password: "sicheres-passwort",
  callbackURL: "/verify-email",
}

let db: Awaited<ReturnType<typeof createTestDb>>
let app: { handle: (request: Request) => Promise<Response> }

function startApp() {
  const auth = createAuth({ db, secret: "test-secret-with-at-least-32-characters", baseURL })
  app = new Elysia({ prefix: "/api" }).use(createAuthApi(() => auth))
}

beforeEach(async () => {
  clearSentEmails()
  db = await createTestDb()
  startApp()
})

// Better Auth's own endpoints, so plain requests instead of Eden.
const post = (path: string, body: object, headers: Record<string, string> = {}) =>
  app.handle(
    new Request(`${baseURL}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseURL, ...headers },
      body: JSON.stringify(body),
    })
  )
const get = (url: string, headers: Record<string, string> = {}) =>
  app.handle(new Request(url, { headers }))

const linkIn = (text: string) => text.match(/http:\/\/localhost:3000\S+/)![0]
const cookieOf = (response: Response) =>
  response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ")

async function signUpAndVerify() {
  await post("/sign-up/email", signupBody)
  return get(linkIn(sentEmails[0].text))
}

describe("signup", () => {
  test("creates the user and their Kanzlei with the user as owner", async () => {
    const response = await post("/sign-up/email", signupBody)
    expect(response.status).toBe(200)

    const [user] = await db.select().from(schema.user)
    const [organization] = await db.select().from(schema.organization)
    const members = await db.select().from(schema.member)
    expect(user).toMatchObject({ email: "julia@advoc8.test", emailVerified: false })
    expect(organization.name).toBe("Kanzlei Müller")
    expect(organization.slug).toStartWith("kanzlei-mueller-")
    expect(members).toHaveLength(1)
    expect(members[0]).toMatchObject({
      userId: user.id,
      organizationId: organization.id,
      role: "owner",
    })
  })

  test.each([undefined, "", "   "])("rejects the Kanzleiname %p", async (organizationName) => {
    const response = await post("/sign-up/email", { ...signupBody, organizationName })
    expect(response.status).toBe(400)
    expect((await response.json()).code).toBe("INVALID_ORGANIZATION_NAME")
    expect(await db.$count(schema.user)).toBe(0)
  })

  test("keeps nothing when the Kanzlei can't be created", async () => {
    db = await createSeparateTestDb()
    startApp()
    await db.execute(sql`drop table member cascade`)
    const response = await post("/sign-up/email", signupBody)
    expect(response.status).toBeGreaterThanOrEqual(400)
    expect(await db.$count(schema.user)).toBe(0)
    expect(await db.$count(schema.organization)).toBe(0)
    expect(sentEmails).toHaveLength(0)
  }, 20_000) // Starts a database of its own.

  test("does not reveal that an email is already registered", async () => {
    await post("/sign-up/email", signupBody)
    clearSentEmails()
    const response = await post("/sign-up/email", { ...signupBody, organizationName: "Andere" })
    expect(response.status).toBe(200)
    expect(await db.$count(schema.organization)).toBe(1)
    expect(sentEmails.map((email) => email.category)).toEqual(["existing-account"])
  })
})

describe("email verification", () => {
  test("is required before logging in and sends a new link", async () => {
    await post("/sign-up/email", signupBody)
    expect(sentEmails.map((email) => email.category)).toEqual(["verify-email"])

    const response = await post("/sign-in/email", signupBody)
    expect(response.status).toBe(403)
    expect((await response.json()).code).toBe("EMAIL_NOT_VERIFIED")
    expect(sentEmails).toHaveLength(2)
  })

  test("the link verifies, logs in and activates the Kanzlei", async () => {
    const response = await signUpAndVerify()
    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("/verify-email")

    const session = await (
      await get(`${baseURL}/api/auth/get-session`, { cookie: cookieOf(response) })
    ).json()
    const [organization] = await db.select().from(schema.organization)
    expect(session.user.emailVerified).toBe(true)
    expect(session.session.activeOrganizationId).toBe(organization.id)
  })

  test("a broken link leads back with an error", async () => {
    const response = await get(
      `${baseURL}/api/auth/verify-email?token=falsch&callbackURL=%2Fverify-email`
    )
    expect(response.headers.get("location")).toContain("/verify-email?error=")
  })
})

describe("password reset", () => {
  test("sets a new password once and ends existing sessions", async () => {
    const cookie = cookieOf(await signUpAndVerify())
    const session = async () =>
      (await get(`${baseURL}/api/auth/get-session`, { cookie })).json()
    expect(await session()).not.toBeNull()
    clearSentEmails()

    await post("/request-password-reset", {
      email: signupBody.email,
      redirectTo: "/reset-password",
    })
    expect(sentEmails.map((email) => email.category)).toEqual(["reset-password"])

    const redirect = await get(linkIn(sentEmails[0].text))
    const target = new URL(redirect.headers.get("location")!, baseURL)
    expect(target.pathname).toBe("/reset-password")
    const token = target.searchParams.get("token")
    const newPassword = "ein-neues-passwort"

    expect((await post("/reset-password", { token, newPassword })).status).toBe(200)
    expect((await post("/reset-password", { token, newPassword })).status).toBe(400)
    expect(await session()).toBeNull()
    expect((await post("/sign-in/email", signupBody)).status).toBe(401)
    expect(
      (await post("/sign-in/email", { ...signupBody, password: newPassword })).status
    ).toBe(200)
  })

  test("answers the same for unknown addresses without sending", async () => {
    const response = await post("/request-password-reset", {
      email: "unbekannt@advoc8.test",
      redirectTo: "/reset-password",
    })
    expect(response.status).toBe(200)
    expect(sentEmails).toHaveLength(0)
  })
})

describe("profile", () => {
  const session = async (cookie: string) =>
    (await get(`${baseURL}/api/auth/get-session`, { cookie })).json()

  test("updates the name, but not to an empty one", async () => {
    const cookie = cookieOf(await signUpAndVerify())
    expect((await post("/update-user", { name: "Julia Weber" }, { cookie })).status).toBe(200)
    expect((await session(cookie)).user.name).toBe("Julia Weber")

    const response = await post("/update-user", { name: "  " }, { cookie })
    expect(response.status).toBe(400)
    expect((await response.json()).code).toBe("INVALID_USER_NAME")
  })

  test("changes the email only after both addresses confirmed", async () => {
    const cookie = cookieOf(await signUpAndVerify())
    clearSentEmails()
    const newEmail = "julia.neu@advoc8.test"
    await post("/change-email", { newEmail, callbackURL: "/profile" }, { cookie })
    expect(sentEmails).toHaveLength(1)
    expect(sentEmails[0]).toMatchObject({ to: [signupBody.email], category: "change-email" })
    expect(sentEmails[0].text).toContain(newEmail)

    const confirmed = await get(linkIn(sentEmails[0].text), { cookie })
    expect(confirmed.headers.get("location")).toBe("/profile?email=confirmed")
    expect(sentEmails[1]).toMatchObject({ to: [newEmail], category: "confirm-new-email" })
    expect((await session(cookie)).user.email).toBe(signupBody.email)

    const changed = await get(linkIn(sentEmails[1].text), { cookie })
    expect(changed.headers.get("location")).toBe("/profile?email=changed")
    expect((await session(cookie)).user).toMatchObject({ email: newEmail, emailVerified: true })
    expect((await post("/sign-in/email", { ...signupBody, email: newEmail })).status).toBe(200)
  })

  test("does not reveal that the new email is taken", async () => {
    const cookie = cookieOf(await signUpAndVerify())
    await post("/sign-up/email", { ...signupBody, email: "lukas@advoc8.test" })
    clearSentEmails()
    const response = await post(
      "/change-email",
      { newEmail: "lukas@advoc8.test", callbackURL: "/profile" },
      { cookie }
    )
    expect(response.status).toBe(200)
    expect(sentEmails).toHaveLength(0)
  })

  test("changes the password only with the current one and ends other sessions", async () => {
    const cookie = cookieOf(await signUpAndVerify())
    const other = cookieOf(await post("/sign-in/email", signupBody))
    const change = (currentPassword: string) =>
      post(
        "/change-password",
        { currentPassword, newPassword: "ein-neues-passwort", revokeOtherSessions: true },
        { cookie }
      )

    const wrong = await change("falsches-passwort")
    expect(wrong.status).toBe(400)
    expect((await wrong.json()).code).toBe("INVALID_PASSWORD")

    const response = await change(signupBody.password)
    expect(response.status).toBe(200)
    expect(await session(other)).toBeNull()
    expect(await session(cookieOf(response))).not.toBeNull()
  })

  test.each(["/update-user", "/change-email", "/change-password"])(
    "%s requires a session",
    async (path) => {
      const body = {
        name: "Fremd",
        newEmail: "fremd@advoc8.test",
        currentPassword: "x",
        newPassword: "ein-neues-passwort",
      }
      expect((await post(path, body)).status).toBe(401)
    }
  )
})
