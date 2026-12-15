import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import { z } from "zod"
import * as schema from "@/lib/db/schema"
import { parseEnv } from "@/lib/parse-env"

const dbEnvSchema = z.object({
  DATABASE_URL: z
    .string({ error: "is missing" })
    .startsWith("postgres", { error: "must be a Postgres connection string" }),
})

export type Database = NodePgDatabase<typeof schema>

// Kept on globalThis so hot reloads in development don't open new pools.
const globalForDb = globalThis as { __advoc8Db?: Database }

/** The shared database connection, opened on first use. */
export function getDb(): Database {
  globalForDb.__advoc8Db ??= drizzle(
    new Pool({ connectionString: parseEnv(dbEnvSchema).DATABASE_URL }),
    { schema }
  )
  return globalForDb.__advoc8Db
}
