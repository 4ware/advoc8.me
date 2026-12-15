import { Elysia } from "elysia"
import { z } from "zod"
import { getAuth, type Auth } from "@/features/auth/lib/auth"
import { findStaff } from "@/features/clients/lib/client-access"
import { ControllingError, controllingHttpStatus } from "@/features/controlling/lib/controlling-error"
import {
  getCases,
  getReceivables,
  getRevenue,
  getStatistics,
  getUtilization,
  saveCapacity,
} from "@/features/controlling/lib/controlling-service"
import { createReport } from "@/features/controlling/lib/report-service"
import {
  capacityInputSchema,
  casesSchema,
  controllingErrorSchema,
  rangeSchema,
  receivablesSchema,
  revenueSchema,
  statisticsSchema,
  utilizationSchema,
} from "@/features/controlling/types/controlling"
import { fileContentSchema } from "@/features/documents/types/document"
import { getDb, type Database } from "@/lib/db"

const errors = {
  401: controllingErrorSchema,
  403: controllingErrorSchema,
  404: controllingErrorSchema,
}
const detail = (summary: string) => ({ summary, tags: ["Controlling"] })

/** Figures about money and people, for owners and admins only. */
export const createControllingApi = (resolveDeps: () => { auth: Auth; db: Database }) =>
  new Elysia({ name: "controlling", prefix: "/controlling" })
    .onError(({ error, status }) => {
      if (error instanceof ControllingError) {
        return status(controllingHttpStatus[error.code], { code: error.code })
      }
    })
    .resolve(async ({ request: { headers } }) => {
      const { auth, db } = resolveDeps()
      const session = await auth.api.getSession({ headers })
      if (!session) throw new ControllingError("UNAUTHORIZED")
      const staff = await findStaff(db, session.user.id, session.session.activeOrganizationId)
      if (!staff?.canManage) throw new ControllingError("FORBIDDEN")
      return { db, staff }
    })
    .get("/revenue", async ({ db, staff, query }) => getRevenue(db, staff, query), {
      query: rangeSchema,
      response: { ...errors, 200: revenueSchema },
      detail: detail("Net fees and payments over time, by client, area and person"),
    })
    .get("/utilization", async ({ db, staff, query }) => getUtilization(db, staff, query), {
      query: rangeSchema,
      response: { ...errors, 200: utilizationSchema },
      detail: detail("Recorded and billable time of each person against their working time"),
    })
    .put(
      "/capacity/:userId",
      async ({ db, staff, params, body }) => {
        await saveCapacity(db, staff, params.userId, body)
        return { ok: true as const }
      },
      {
        params: z.object({ userId: z.string() }),
        body: capacityInputSchema,
        response: { ...errors, 200: z.object({ ok: z.literal(true) }) },
        detail: detail("Change the weekly hours and internal cost of a person"),
      }
    )
    .get("/receivables", async ({ db, staff }) => getReceivables(db, staff), {
      response: { ...errors, 200: receivablesSchema },
      detail: detail("Open invoices by how long they are overdue"),
    })
    .get("/cases", async ({ db, staff, query }) => getCases(db, staff, query), {
      query: rangeSchema,
      response: { ...errors, 200: casesSchema },
      detail: detail("Time, fees and cost of each case"),
    })
    .get("/statistics", async ({ db, staff, query }) => getStatistics(db, staff, query), {
      query: rangeSchema,
      response: { ...errors, 200: statisticsSchema },
      detail: detail("Numbers of clients and cases, durations and activities"),
    })
    .get(
      "/report",
      async ({ db, staff, query, set }) => {
        set.headers["content-type"] = "application/octet-stream"
        set.headers["cache-control"] = "no-store"
        return (await createReport(db, staff, query)) as unknown as ArrayBuffer
      },
      {
        query: rangeSchema,
        response: { ...errors, 200: fileContentSchema },
        detail: detail("All figures of a period as a PDF"),
      }
    )

export const controllingApi = createControllingApi(() => ({ auth: getAuth(), db: getDb() }))
