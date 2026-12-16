import { boolean, index, jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core"
import { organization } from "@/features/auth/lib/auth-schema"
import { client } from "@/features/clients/lib/client-schema"
import { workflowTriggers, type WorkflowInput } from "@/features/workflows/types/workflow"

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID())

/** Tasks that are created by themselves when something happens. */
export const workflow = pgTable(
  "workflow",
  {
    id: id(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    trigger: text("trigger", { enum: workflowTriggers }).notNull(),
    area: text("area").$type<WorkflowInput["area"]>().default("").notNull(),
    category: text("category").$type<WorkflowInput["category"]>().default("").notNull(),
    enabled: boolean("enabled").notNull(),
    steps: jsonb("steps").$type<WorkflowInput["steps"]>().notNull(),
    updatedBy: text("updated_by").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("workflow_organization_idx").on(table.organizationId, table.trigger)]
)

/** Where a workflow has run, so that it runs only once for each of them. */
export const workflowRun = pgTable(
  "workflow_run",
  {
    id: id(),
    workflowId: text("workflow_id")
      .notNull()
      .references(() => workflow.id, { onDelete: "cascade" }),
    /** Id of the client, case, document or intake. */
    subjectId: text("subject_id").notNull(),
    clientId: text("client_id").references(() => client.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [unique("workflow_run_subject_unique").on(table.workflowId, table.subjectId)]
)
