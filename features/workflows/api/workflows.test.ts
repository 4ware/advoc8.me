import { beforeEach, describe, expect, test } from "bun:test"
import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import { createCaseApi } from "@/features/cases/api"
import { createClientApi } from "@/features/clients/api"
import { getToday } from "@/features/clients/lib/retention"
import { emptyClient } from "@/features/clients/types/client"
import { isWorkday } from "@/features/tasks/lib/holidays"
import { createTaskApi } from "@/features/tasks/api"
import { createTeamApi } from "@/features/team/api"
import { createWorkflowApi } from "@/features/workflows/api"
import { emptyStep, emptyWorkflow } from "@/features/workflows/types/workflow"
import { addDays } from "@/lib/day"
import type { Database } from "@/lib/db"
import { member, user } from "@/lib/db/schema"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"

const baseURL = "http://localhost:3000"
const secret = "test-secret-with-at-least-32-characters"
const password = "sicheres-passwort"
const input = { ...emptyWorkflow, name: "Neue Akte", steps: [{ ...emptyStep, title: "Vollmacht" }] }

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
    .use(createTaskApi(deps))
    .use(createWorkflowApi(deps))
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
async function openCase(more: object = {}) {
  const { id: clientId } = await call("POST", "/clients", {
    ...emptyClient,
    lastName: "Schmidt",
    opponents: [],
  })
  const { id } = await call("POST", "/cases", {
    clientId,
    title: "Kündigung",
    area: "labor",
    description: "",
    responsibleUserId: "",
    openedOn: getToday(),
    opponents: [],
    ...more,
  })
  return { clientId, caseId: id as string }
}
const listTasks = async () => (await call("GET", "/tasks")).tasks

describe("workflows", () => {
  test("create their tasks for the responsible person on a workday", async () => {
    const [{ userId }] = await call("GET", "/clients/colleagues")
    await call("POST", "/workflows", {
      ...input,
      steps: [input.steps[0], { ...emptyStep, kind: "follow-up", title: "Sachstand", days: 30 }],
    })
    const { caseId, clientId } = await openCase({ responsibleUserId: userId })
    const tasks = await listTasks()
    expect(tasks).toMatchObject([
      { title: "Vollmacht", kind: "task", caseId, clientId, assigneeUserId: userId, createdBy: "Workflow „Neue Akte“" },
      { title: "Sachstand", kind: "follow-up" },
    ])
    expect(tasks[1].dueOn >= addDays(getToday(), 30)).toBe(true)
    for (const { dueOn } of tasks) expect(isWorkday(dueOn, "")).toBe(true)
    const { workflows } = await call("GET", "/workflows")
    expect(workflows[0]).toMatchObject({ runs: 1, updatedBy: "Julia Meyer" })
    expect(workflows[0].lastRunAt).toBeNumber()
  })

  test("wait for their condition and can be switched off", async () => {
    const { id } = await call("POST", "/workflows", { ...input, area: "tenancy" })
    await openCase()
    expect(await listTasks()).toHaveLength(0)
    await openCase({ area: "tenancy" })
    expect(await listTasks()).toHaveLength(1)
    await call("PUT", `/workflows/${id}`, { ...input, enabled: false })
    await openCase({ area: "tenancy" })
    expect(await listTasks()).toHaveLength(1)
  })

  test("run once per case, also when it is closed again", async () => {
    await call("POST", "/workflows", { ...input, trigger: "case-closed" })
    const { caseId, clientId } = await openCase()
    for (const status of ["closed", "open", "closed"]) {
      await call("POST", `/cases/${caseId}/status`, { status, note: "" })
    }
    // A closed case takes nothing new, so the task belongs to the client.
    expect(await listTasks()).toMatchObject([{ clientId, caseId: "", notes: expect.stringMatching(/^Akte 1\//) }])
  })

  test("give nothing to people who have left", async () => {
    await joinTeam()
    const [lukas] = await db.select().from(user).where(eq(user.email, "lukas@advoc8.test"))
    await call("POST", "/workflows", { ...input, steps: [{ ...input.steps[0], assigneeUserId: lukas.id }] })
    await openCase()
    expect((await listTasks())[0].assigneeUserId).toBe(lukas.id)
    await db.delete(member).where(eq(member.userId, lukas.id))
    const { caseId } = await openCase()
    const [{ userId }] = await call("GET", "/clients/colleagues")
    const task = (await listTasks()).find((entry: { caseId: string }) => entry.caseId === caseId)
    expect(task.assigneeUserId).toBe(userId)
  })

  test("are changed by owners and admins of the Kanzlei only", async () => {
    const { id } = await call("POST", "/workflows", input)
    const lukas = await joinTeam()
    expect((await call("GET", "/workflows", undefined, lukas)).canManage).toBe(false)
    expect((await send("POST", "/workflows", input, lukas)).status).toBe(403)
    expect((await send("DELETE", `/workflows/${id}`, undefined, lukas)).status).toBe(403)
    const other = await found("fremd@advoc8.test", "Kanzlei Nord")
    expect((await call("GET", "/workflows", undefined, other)).workflows).toEqual([])
    expect((await send("PUT", `/workflows/${id}`, input, other)).status).toBe(404)
    expect((await send("DELETE", `/workflows/${id}`, undefined, other)).status).toBe(404)
    expect((await send("GET", "/workflows", undefined, "")).status).toBe(401)
    await call("DELETE", `/workflows/${id}`)
  })

  test("never create deadlines and only know the team", async () => {
    const step = { ...input.steps[0] }
    expect((await send("POST", "/workflows", { ...input, steps: [{ ...step, kind: "deadline" }] })).status).toBe(422)
    expect((await send("POST", "/workflows", { ...input, steps: [] })).status).toBe(422)
    expect((await send("POST", "/workflows", { ...input, steps: [{ ...step, assigneeUserId: "x" }] })).status).toBe(400)
  })
})
