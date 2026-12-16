import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test"
import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { createAuthApi } from "@/features/auth/api"
import { createAuth } from "@/features/auth/lib/auth"
import { createClientApi } from "@/features/clients/api"
import { getToday } from "@/features/clients/lib/retention"
import { emptyClient } from "@/features/clients/types/client"
import { createReminderApi, createTaskApi } from "@/features/tasks/api"
import { sendReminders } from "@/features/tasks/lib/reminders"
import { emptyTask, type TaskDetail } from "@/features/tasks/types/task"
import { createTeamApi } from "@/features/team/api"
import { addDays } from "@/lib/day"
import type { Database } from "@/lib/db"
import { member, task, taskLog, taskNotice, user } from "@/lib/db/schema"
import * as transport from "@/lib/email/transport"
import { createTestDb } from "@/tests/db"
import { clearSentEmails, sentEmails } from "@/tests/email"

const baseURL = "http://localhost:3000"
const secret = "test-secret-with-at-least-32-characters"
const password = "sicheres-passwort"
const owner = "julia@advoc8.test"
const lukas = "lukas@advoc8.test"
const today = getToday()

let db: Database
let app: { handle: (request: Request) => Promise<Response> }
let cronSecret: string | undefined
let cookie: string
let ownerId: string

// Also when a test fails before it restores them itself.
afterEach(() => mock.restore())

beforeEach(async () => {
  clearSentEmails()
  cronSecret = "cron-secret"
  db = await createTestDb()
  const auth = createAuth({ db, secret, baseURL })
  const deps = () => ({ auth, db, secret, baseURL })
  app = new Elysia({ prefix: "/api" })
    .use(createAuthApi(() => auth))
    .use(createTeamApi(deps))
    .use(createClientApi(deps))
    .use(createTaskApi(deps))
    .use(createReminderApi(() => ({ db, baseURL, secret: cronSecret })))
  cookie = await found(owner)
  ownerId = await userIdOf(owner)
})

const send = (method: string, path: string, as = "", body?: object, headers = {}) =>
  app.handle(
    new Request(`${baseURL}/api${path}`, {
      method,
      headers: {
        origin: baseURL,
        cookie: as,
        ...(body ? { "content-type": "application/json" } : {}),
        ...headers,
      },
      body: body && JSON.stringify(body),
    })
  )
const cookieOf = (response: Response) =>
  response.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ")
const lastEmail = () => sentEmails[sentEmails.length - 1]
const linkIn = (text: string) => new URL(text.match(/http:\/\/localhost:3000\S+/)![0])
const codeOf = async (response: Response) => (await response.json()).code
const userIdOf = async (email: string) =>
  (await db.select().from(user).where(eq(user.email, email)))[0].id

async function found(email: string, organizationName = "Kanzlei Westend") {
  await send("POST", "/auth/sign-up/email", "", { organizationName, name: "Julia Meyer", email, password })
  return cookieOf(await app.handle(new Request(linkIn(lastEmail().text))))
}

async function joinTeam(email = lukas) {
  await send("POST", "/team/invitations", cookie, { email, position: "trainee", isAdmin: false })
  const link = linkIn(lastEmail().text)
  await send("POST", "/auth/sign-up/email", "", {
    email,
    name: "Lukas Weber",
    password,
    invitationId: link.searchParams.get("id"),
    invitationToken: link.searchParams.get("token"),
  })
  return cookieOf(await send("POST", "/auth/sign-in/email", "", { email, password }))
}

const deadline = (more: object = {}) => ({
  ...emptyTask,
  kind: "deadline",
  title: "Berufung einlegen",
  assigneeUserId: ownerId,
  dueOn: addDays(today, 30),
  reminderOn: addDays(today, 23),
  ...more,
})
const todo = (more: object = {}) => ({ ...emptyTask, title: "Akte anlegen", dueOn: today, ...more })

async function create(values: object, as = cookie): Promise<string> {
  const response = await send("POST", "/tasks", as, values)
  expect(response.status).toBe(200)
  return (await response.json()).id
}
const read = async (id: string, as = cookie): Promise<TaskDetail> =>
  (await send("GET", `/tasks/${id}`, as)).json()
const list = async (query = "", as = cookie): Promise<string[]> =>
  (await (await send("GET", `/tasks?${query}`, as)).json()).tasks.map(
    ({ title }: { title: string }) => title
  )
const actionsOf = async (id: string) => (await read(id)).log.map(({ action }) => action)

describe("items", () => {
  test("deadlines need a responsible person and an early warning", async () => {
    for (const changes of [
      { assigneeUserId: "" },
      { reminderOn: "" },
      { reminderOn: addDays(today, 31) },
      { dueOn: "2026-02-30" },
      { title: " " },
    ]) {
      expect((await send("POST", "/tasks", cookie, deadline(changes))).status).toBe(422)
    }
    expect((await send("POST", "/tasks", cookie, todo())).status).toBe(200)
  })

  test("are filtered and ordered by urgency", async () => {
    await create(deadline({ dueOn: addDays(today, 5), reminderOn: today }))
    await create(todo({ title: "Später", dueTime: "15:00" }))
    await create(todo({ title: "Früher", dueTime: "09:30", assigneeUserId: ownerId }))
    const closed = await create(todo({ title: "Fertig" }))
    await send("POST", `/tasks/${closed}/close`, cookie, { status: "done", note: "" })

    expect(await list("status=open")).toEqual(["Früher", "Später", "Berufung einlegen"])
    expect(await list("status=closed")).toEqual(["Fertig"])
    expect(await list("kind=deadline")).toEqual(["Berufung einlegen"])
    expect(await list(`assignee=${ownerId}&to=${today}`)).toEqual(["Früher"])
    expect(await list("assignee=none&status=open")).toEqual(["Später"])
    expect(await list(`from=${addDays(today, 1)}`)).toEqual(["Berufung einlegen"])
  })

  test("belong to clients and people of the own Kanzlei", async () => {
    const stranger = await found("other@advoc8.test", "Kanzlei Nord")
    const strangerId = await userIdOf("other@advoc8.test")
    const created = await send("POST", "/clients", stranger, { ...emptyClient, lastName: "Koch", opponents: [] })
    const { id: clientId } = await created.json()
    for (const changes of [{ clientId }, { assigneeUserId: strangerId }]) {
      expect(await codeOf(await send("POST", "/tasks", cookie, deadline(changes)))).toBe("INVALID_REFERENCE")
      const id = await create(deadline())
      const update = { ...deadline(changes), changeNote: "" }
      expect(await codeOf(await send("PATCH", `/tasks/${id}`, cookie, update))).toBe("INVALID_REFERENCE")
    }
  })
})

describe("control of deadlines", () => {
  test("someone else has to verify them, also after a change of date", async () => {
    const lukasCookie = await joinTeam()
    const id = await create(deadline())
    const verify = (as: string, dueOn = addDays(today, 30)) =>
      send("POST", `/tasks/${id}/verify`, as, { dueOn })

    expect((await read(id)).canVerify).toBe(false)
    expect(await codeOf(await verify(cookie))).toBe("SELF_VERIFICATION")
    expect((await read(id, lukasCookie)).canVerify).toBe(true)
    expect(await codeOf(await verify(lukasCookie, today))).toBe("DATE_CHANGED")
    expect((await verify(lukasCookie)).status).toBe(200)
    expect((await read(id)).task.verifiedBy).toBe("Lukas Weber")
    expect(await codeOf(await verify(lukasCookie))).toBe("INVALID_STATUS")

    const moved = deadline({ dueOn: addDays(today, 40) })
    const patch = (values: object) => send("PATCH", `/tasks/${id}`, lukasCookie, values)
    expect(await codeOf(await patch({ ...moved, changeNote: " " }))).toBe("NOTE_REQUIRED")
    expect((await patch({ ...moved, changeNote: "Verlängert durch das Gericht" })).status).toBe(200)
    const { task: changed, log } = await read(id)
    expect(changed).toMatchObject({ verifiedBy: "", verifiedAt: null, dueOn: addDays(today, 40) })
    expect(log[0]).toMatchObject({ action: "rescheduled", userName: "Lukas Weber" })
    expect(log[0].detail).toContain("Verlängert durch das Gericht")
    // Lukas set the new date, so now Julia has to look at it.
    expect(await codeOf(await verify(lukasCookie, changed.dueOn))).toBe("SELF_VERIFICATION")
    expect((await verify(cookie, changed.dueOn)).status).toBe(200)
  })

  test("a Kanzlei of one verifies its own", async () => {
    const id = await create(deadline())
    expect((await read(id)).canVerify).toBe(true)
    expect((await send("POST", `/tasks/${id}/verify`, cookie, { dueOn: addDays(today, 30) })).status).toBe(200)
  })

  test("closing needs a note, nothing can be deleted and everything is logged", async () => {
    const id = await create(deadline())
    const close = (status: string, note: string) =>
      send("POST", `/tasks/${id}/close`, cookie, { status, note })
    expect(await codeOf(await close("done", ""))).toBe("NOTE_REQUIRED")
    expect((await close("done", "Per beA eingereicht")).status).toBe(200)
    expect((await read(id)).task).toMatchObject({
      status: "done",
      closedBy: "Julia Meyer",
      closingNote: "Per beA eingereicht",
    })
    expect(await codeOf(await close("cancelled", "Doppelt"))).toBe("INVALID_STATUS")
    const update = { ...deadline(), changeNote: "" }
    expect(await codeOf(await send("PATCH", `/tasks/${id}`, cookie, update))).toBe("INVALID_STATUS")
    expect((await send("POST", `/tasks/${id}/reopen`, cookie)).status).toBe(200)
    expect((await send("DELETE", `/tasks/${id}`, cookie)).status).toBe(404)

    await send("PATCH", `/tasks/${id}`, cookie, { ...update, title: "Neu", assigneeUserId: ownerId })
    expect(await codeOf(await send("PATCH", `/tasks/${id}`, cookie, { ...update, kind: "task" }))).toBe("INVALID_STATUS")
    expect(await actionsOf(id)).toEqual(["updated", "reopened", "done", "created"])
    expect((await read(id)).log[0].detail).toBe("Geändert: Bezeichnung")
    const log = await (await send("GET", "/tasks/log", cookie)).json()
    expect(log[0]).toMatchObject({ taskId: id, title: "Neu", action: "updated" })
  })

  test("protects clients with open deadlines from deletion", async () => {
    const created = await send("POST", "/clients", cookie, { ...emptyClient, lastName: "Koch", opponents: [] })
    const { id: clientId } = await created.json()
    const id = await create(deadline({ clientId }))
    const exported = await (await send("POST", `/clients/${clientId}/export`, cookie)).json()
    expect(exported.data["Fristen und Aufgaben"]).toMatchObject([{ Bezeichnung: "Berufung einlegen" }])
    const remove = () => send("DELETE", `/clients/${clientId}`, cookie)
    expect(await codeOf(await remove())).toBe("OPEN_DEADLINES")
    await send("POST", `/tasks/${id}/close`, cookie, { status: "cancelled", note: "Kein Mandat" })
    expect((await remove()).status).toBe(200)
    expect(await db.$count(task)).toBe(0)
    expect(await db.$count(taskLog)).toBe(0)
  })
})

describe("overview", () => {
  test("counts for the user and the team", async () => {
    await joinTeam()
    const lukasId = await userIdOf(lukas)
    await create(deadline({ dueOn: addDays(today, -1), reminderOn: addDays(today, -8) }))
    await create(deadline({ dueOn: addDays(today, 7), reminderOn: today, assigneeUserId: lukasId }))
    await create(todo({ assigneeUserId: ownerId }))
    await create(todo({ title: "Niemand" }))
    await create(todo({ kind: "appointment", title: "Verhandlung", assigneeUserId: ownerId }))
    await create(todo({ kind: "appointment", title: "Vorbei", dueOn: addDays(today, -1), assigneeUserId: ownerId }))

    const summary = await (await send("GET", "/tasks/summary", cookie)).json()
    expect(summary).toMatchObject({ openTasks: 2, overdueTasks: 1, upcomingDeadlines: 2 })
    expect(summary.today.map(({ title }: { title: string }) => title)).toEqual([
      "Berufung einlegen",
      "Akte anlegen",
      "Verhandlung",
    ])

    const load = () => send("GET", "/tasks/team", cookie).then((response) => response.json())
    expect(await load()).toEqual([
      { userId: ownerId, name: "Julia Meyer", overdue: 1, today: 1, nextWeek: 0, deadlines: 1, open: 2 },
      { userId: lukasId, name: "Lukas Weber", overdue: 0, today: 0, nextWeek: 1, deadlines: 1, open: 1 },
      { userId: null, name: "Nicht zugewiesen", overdue: 0, today: 1, nextWeek: 0, deadlines: 0, open: 1 },
    ])
    // Someone who leaves keeps nothing; their items show up as unassigned.
    await db.delete(member).where(eq(member.userId, lukasId))
    expect((await load())[1]).toMatchObject({ userId: null, nextWeek: 1, open: 2 })
    expect(await list("assignee=none&kind=deadline")).toEqual(["Berufung einlegen"])
  })
})

describe("reminders", () => {
  const run = (day = today) => sendReminders({ db, baseURL }, day)

  test("reach the responsible person once and escalate when due", async () => {
    await joinTeam()
    const lukasId = await userIdOf(lukas)
    const id = await create(deadline({ title: "Streng geheim", assigneeUserId: lukasId }))
    clearSentEmails()

    expect(await run()).toEqual({ sent: 0, failed: 0 })
    expect(await run(addDays(today, 23))).toEqual({ sent: 1, failed: 0 })
    expect(lastEmail()).toMatchObject({ to: [lukas], subject: "Demnächst fällig: 1 Frist" })
    expect(JSON.stringify(sentEmails)).not.toContain("geheim")
    // Nobody gets the same reminder twice, not even a day later.
    expect((await run(addDays(today, 24))).sent).toBe(0)

    expect((await run(addDays(today, 30))).sent).toBe(2)
    expect((await run(addDays(today, 31))).sent).toBe(2)
    expect((await run(addDays(today, 31))).sent).toBe(0)
    expect((await run(addDays(today, 32))).sent).toBe(2)
    expect((await actionsOf(id)).filter((action) => action === "escalated")).toHaveLength(6)

    await send("POST", `/tasks/${id}/close`, cookie, { status: "done", note: "Erledigt" })
    expect((await run(addDays(today, 33))).sent).toBe(0)
  })

  test("are collected in one email per person and stay in the Kanzlei", async () => {
    await found("other@advoc8.test", "Kanzlei Nord")
    await create(deadline({ dueOn: today, reminderOn: today }))
    await create(todo())
    clearSentEmails()
    expect(await run()).toEqual({ sent: 1, failed: 0 })
    expect(sentEmails).toHaveLength(1)
    expect(sentEmails[0]).toMatchObject({
      to: [owner],
      subject: "Heute fällig: 1 Frist, 1 weiterer Eintrag",
    })
  })

  test("are tried again after a failure", async () => {
    await create(todo())
    const log = spyOn(console, "error").mockImplementation(() => {})
    const broken = spyOn(transport, "getEmailTransport").mockImplementation(() => async () => {
      throw new Error("Resend is down")
    })
    expect(await run()).toEqual({ sent: 0, failed: 1 })
    broken.mockRestore()
    log.mockRestore()
    expect(await db.$count(taskNotice)).toBe(0)
    expect(await run()).toEqual({ sent: 1, failed: 0 })
  })

  test("can only be started with the secret", async () => {
    const start = (authorization: string) =>
      send("POST", "/reminders", "", undefined, { authorization })
    expect((await start("")).status).toBe(401)
    expect((await start("Bearer wrong")).status).toBe(401)
    expect(await (await start("Bearer cron-secret")).json()).toEqual({ sent: 0, failed: 0 })
    cronSecret = undefined
    expect((await start("Bearer undefined")).status).toBe(404)
  })
})

test("access ends at the own Kanzlei and needs a login", async () => {
  const id = await create(deadline())
  const stranger = await found("other@advoc8.test", "Kanzlei Nord")
  const requests: Array<[string, string, object?]> = [
    ["GET", ""],
    ["PATCH", "", { ...deadline({ assigneeUserId: await userIdOf("other@advoc8.test") }), changeNote: "x" }],
    ["POST", "/verify", { dueOn: addDays(today, 30) }],
    ["POST", "/close", { status: "done", note: "x" }],
    ["POST", "/reopen"],
  ]
  for (const [method, path, body] of requests) {
    expect((await send(method, `/tasks/${id}${path}`, stranger, body)).status).toBe(404)
    expect((await send(method, `/tasks/${id}${path}`, "", body)).status).toBe(401)
  }
  expect(await list("", stranger)).toEqual([])
  expect(await (await send("GET", "/tasks/log", stranger)).json()).toEqual([])
  expect((await (await send("GET", "/tasks/summary", stranger)).json()).upcomingDeadlines).toBe(0)
})
