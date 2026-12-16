import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core"
import { client } from "@/features/clients/lib/client-schema"
import { intakeStatuses, type IntakeData } from "@/features/intake/types/intake"

/** What a client has been asked to fill in. At most one per client is open. */
export const clientIntake = pgTable(
  "client_intake",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    clientId: text("client_id")
      .notNull()
      .references(() => client.id, { onDelete: "cascade" }),
    status: text("status", { enum: intakeStatuses }).default("requested").notNull(),
    note: text("note").default("").notNull(),
    data: jsonb("data").$type<IntakeData>(),
    requestedBy: text("requested_by").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    submittedBy: text("submitted_by").default("").notNull(),
    submittedAt: timestamp("submitted_at"),
    acceptedBy: text("accepted_by").default("").notNull(),
    acceptedAt: timestamp("accepted_at"),
  },
  (table) => [index("client_intake_client_idx").on(table.clientId, table.createdAt)]
)
