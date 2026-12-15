import { beforeEach, expect, test } from "bun:test"
import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import { createOrganizationApi } from "@/features/organization/api"
import type { Database } from "@/lib/db"
import { member, organization, user } from "@/lib/db/schema"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"

const baseURL = "http://localhost:3000"
let db: Database
let app: { handle: (request: Request) => Promise<Response> }

beforeEach(async () => {
  clearSentEmails()
  db = await createTestDb()
  const auth = createAuth({ db, secret: "test-secret-with-at-least-32-characters", baseURL })
  app = new Elysia({ prefix: "/api" })
    .use(createAuthApi(() => auth))
    .use(createOrganizationApi(() => ({ auth, db })))
})

const send = (method: string, path: string, body: object, cookie = "") =>
  app.handle(
    new Request(`${baseURL}/api${path}`, {
      method,
      headers: { origin: baseURL, cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  )
async function found(email: string, organizationName: string) {
  await send("POST", "/auth/sign-up/email", {
    organizationName,
    name: "Julia Meyer",
    email,
    password: "sicheres-passwort",
  })
  const link = sentEmails.at(-1)!.text.match(/http:\/\/localhost:3000\S+/)![0]
  const response = await app.handle(new Request(link))
  return response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ")
}
const rename = (name: string, cookie?: string) => send("PATCH", "/organization", { name }, cookie)
const names = async () =>
  (await db.select({ name: organization.name }).from(organization)).map(({ name }) => name).sort()

test("owners rename their own Kanzlei only", async () => {
  const cookie = await found("julia@advoc8.test", "Kanzlei Westend")
  await found("eva@advoc8.test", "Kanzlei Ost")
  expect((await rename("  ", cookie)).status).toBe(422)
  expect((await rename("Kanzlei Nord", cookie)).status).toBe(200)
  expect(await names()).toEqual(["Kanzlei Nord", "Kanzlei Ost"])
})

test("members and strangers can't", async () => {
  const cookie = await found("julia@advoc8.test", "Kanzlei Westend")
  expect((await rename("Neu")).status).toBe(401)
  await db.update(member).set({ role: "member" })
  await db.update(user).set({ isAdmin: false }).where(eq(user.email, "julia@advoc8.test"))
  expect((await rename("Neu", cookie)).status).toBe(403)
  expect(await names()).toEqual(["Kanzlei Westend"])
})
