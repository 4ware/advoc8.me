import { timingSafeEqual } from "node:crypto"
import { Elysia } from "elysia"
import { z } from "zod"
import { getAuth, getAuthEnv, type Auth } from "@/features/auth/lib/auth"
import { findStaff } from "@/features/clients/lib/client-access"
import { sendReminders } from "@/features/tasks/lib/reminders"
import { TaskError, taskHttpStatus } from "@/features/tasks/lib/task-error"
import {
  closeTask,
  createTask,
  getDeadlineLog,
  getSummary,
  getTask,
  getTeamLoad,
  listTasks,
  reopenTask,
  updateTask,
  verifyTask,
} from "@/features/tasks/lib/task-service"
import {
  closeTaskSchema,
  deadlineLogSchema,
  reminderResultSchema,
  taskDetailSchema,
  taskErrorSchema,
  taskInputSchema,
  taskListSchema,
  taskQuerySchema,
  taskSummarySchema,
  teamLoadSchema,
  updateTaskSchema,
  verifyTaskSchema,
} from "@/features/tasks/types/task"
import { getDb, type Database } from "@/lib/db"

const errors = {
  400: taskErrorSchema,
  401: taskErrorSchema,
  403: taskErrorSchema,
  404: taskErrorSchema,
  409: taskErrorSchema,
  500: taskErrorSchema,
}
const idParams = z.object({ id: z.string() })
const okSchema = z.object({ ok: z.literal(true) })
const ok = { ...errors, 200: okSchema }
const detail = (summary: string) => ({ summary, tags: ["Tasks"] })

async function done(work: Promise<unknown>) {
  await work
  return { ok: true as const }
}

/** Deadlines, follow-ups, tasks and appointments, for all members. */
export const createTaskApi = (resolveDeps: () => { auth: Auth; db: Database }) =>
  new Elysia({ name: "tasks", prefix: "/tasks" })
    .onError(({ error, status }) => {
      if (error instanceof TaskError) {
        return status(taskHttpStatus[error.code], { code: error.code })
      }
    })
    .resolve(async ({ request: { headers } }) => {
      const { auth, db } = resolveDeps()
      const session = await auth.api.getSession({ headers })
      if (!session) throw new TaskError("UNAUTHORIZED")
      const staff = await findStaff(db, session.user.id, session.session.activeOrganizationId)
      if (!staff) throw new TaskError("FORBIDDEN")
      return { db, staff }
    })
    .get("/", async ({ db, staff, query }) => listTasks(db, staff, query), {
      query: taskQuerySchema,
      response: { ...errors, 200: taskListSchema },
      detail: detail("List deadlines, follow-ups, tasks and appointments"),
    })
    .post("/", async ({ db, staff, body }) => createTask(db, staff, body), {
      body: taskInputSchema,
      response: { ...errors, 200: idParams },
      detail: detail("Add an item"),
    })
    .get("/summary", async ({ db, staff }) => getSummary(db, staff), {
      response: { ...errors, 200: taskSummarySchema },
      detail: detail("Read what matters today"),
    })
    .get("/team", async ({ db, staff }) => getTeamLoad(db, staff), {
      response: { ...errors, 200: teamLoadSchema },
      detail: detail("Read how much everyone has to do"),
    })
    .get("/log", async ({ db, staff }) => getDeadlineLog(db, staff), {
      response: { ...errors, 200: deadlineLogSchema },
      detail: detail("Read the latest log entries about deadlines"),
    })
    .get("/:id", async ({ db, staff, params }) => getTask(db, staff, params.id), {
      params: idParams,
      response: { ...errors, 200: taskDetailSchema },
      detail: detail("Read an item with its log"),
    })
    .patch(
      "/:id",
      async ({ db, staff, params, body }) => done(updateTask(db, staff, params.id, body)),
      {
        params: idParams,
        body: updateTaskSchema,
        response: ok,
        detail: detail("Change an item; moved deadlines need a reason"),
      }
    )
    .post(
      "/:id/verify",
      async ({ db, staff, params, body }) =>
        done(verifyTask(db, staff, params.id, body.dueOn)),
      {
        params: idParams,
        body: verifyTaskSchema,
        response: ok,
        detail: detail("Confirm a deadline that someone else entered"),
      }
    )
    .post(
      "/:id/close",
      async ({ db, staff, params, body }) => done(closeTask(db, staff, params.id, body)),
      {
        params: idParams,
        body: closeTaskSchema,
        response: ok,
        detail: detail("Complete or cancel an item"),
      }
    )
    .post("/:id/reopen", async ({ db, staff, params }) => done(reopenTask(db, staff, params.id)), {
      params: idParams,
      response: ok,
      detail: detail("Open a completed or cancelled item again"),
    })

function isAuthorized(header: string | null, secret: string) {
  const expected = Buffer.from(`Bearer ${secret}`)
  const actual = Buffer.from(header ?? "")
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

/** Called by a scheduler, not by users. Doesn't exist without a secret. */
export const createReminderApi = (
  resolveDeps: () => { db: Database; baseURL: string; secret: string | undefined }
) =>
  new Elysia({ name: "reminders" }).post(
    "/reminders",
    async ({ request, status }) => {
      const { secret, ...context } = resolveDeps()
      if (!secret) return status(404, { code: "NOT_FOUND" as const })
      if (!isAuthorized(request.headers.get("authorization"), secret)) {
        return status(401, { code: "UNAUTHORIZED" as const })
      }
      return sendReminders(context)
    },
    {
      response: { 200: reminderResultSchema, 401: taskErrorSchema, 404: taskErrorSchema },
      detail: detail("Send due reminders and escalations (scheduler only)"),
    }
  )

export const taskApi = createTaskApi(() => ({ auth: getAuth(), db: getDb() }))
export const reminderApi = createReminderApi(() => ({
  db: getDb(),
  baseURL: getAuthEnv().BETTER_AUTH_URL,
  secret: process.env.CRON_SECRET || undefined,
}))
