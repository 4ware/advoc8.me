import { integer, pgTable, primaryKey, text } from "drizzle-orm/pg-core"
import { organization, user } from "@/features/auth/lib/auth-schema"

/**
 * Working time and cost of a person, for controlling only. Not tied to the
 * membership, so old cases keep their costs when someone leaves the team.
 */
export const staffCapacity = pgTable(
  "staff_capacity",
  {
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    weeklyMinutes: integer("weekly_minutes"),
    /** Whole cents. */
    hourlyCost: integer("hourly_cost"),
  },
  (table) => [primaryKey({ columns: [table.organizationId, table.userId] })]
)
