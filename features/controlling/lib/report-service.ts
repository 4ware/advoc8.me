import { eq } from "drizzle-orm"
import type { Staff } from "@/features/clients/lib/client-access"
import { getToday } from "@/features/clients/lib/retention"
import {
  getCases,
  getReceivables,
  getRevenue,
  getStatistics,
  getUtilization,
} from "@/features/controlling/lib/controlling-service"
import { untilToday } from "@/features/controlling/lib/period"
import { renderReport } from "@/features/controlling/lib/render-report"
import type { Range } from "@/features/controlling/types/controlling"
import type { Database } from "@/lib/db"
import { organization } from "@/lib/db/schema"

/** Everything in one PDF. It is not stored, because it is right only today. */
export async function createReport(db: Database, staff: Staff, range: Range) {
  const [[{ name }], revenue, { people }, receivables, { cases, unassignedMinutes }, statistics] = await Promise.all([
    db
      .select({ name: organization.name })
      .from(organization)
      .where(eq(organization.id, staff.organizationId)),
    getRevenue(db, staff, range),
    getUtilization(db, staff, range),
    getReceivables(db, staff),
    getCases(db, staff, range),
    getStatistics(db, staff, range),
  ])
  const today = getToday()
  return renderReport({
    organizationName: name,
    range: untilToday(range, today),
    today,
    revenue,
    people,
    receivables,
    cases,
    unassignedMinutes,
    statistics,
  })
}
