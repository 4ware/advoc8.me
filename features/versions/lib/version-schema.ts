import {
  bigserial,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core"
import { organization, user } from "@/features/auth/lib/auth-schema"
import { client } from "@/features/clients/lib/client-schema"
import {
  versionActions,
  versionedEntities,
  type VersionValues,
} from "@/features/versions/types/version"

/**
 * Every change to a client, case, document or task with the values before and
 * after. Rows are only ever added, and go with the client they concern.
 */
export const recordVersion = pgTable(
  "record_version",
  {
    /** Counts up, so it also gives the order. */
    id: bigserial("id", { mode: "number" }).primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** The client the record belongs to now; null for the Kanzlei's own. */
    clientId: text("client_id").references(() => client.id, { onDelete: "cascade" }),
    entity: text("entity", { enum: versionedEntities }).notNull(),
    /** No reference: versions of a deleted document stay. */
    entityId: text("entity_id").notNull(),
    number: integer("number").notNull(),
    /** What the record was called at the time. */
    title: text("title").notNull(),
    action: text("action", { enum: versionActions }).notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    /** Kept, so the version stays readable without the account. */
    userName: text("user_name").notNull(),
    /** Only fields that changed; null when the record was created. */
    before: jsonb("before").$type<VersionValues>(),
    /** Only fields that changed; null when the record was deleted. */
    after: jsonb("after").$type<VersionValues>(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    unique("record_version_number_unique").on(table.entity, table.entityId, table.number),
    index("record_version_organization_idx").on(table.organizationId, table.id),
    index("record_version_client_idx").on(table.clientId),
  ]
)
