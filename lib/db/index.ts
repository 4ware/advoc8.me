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
const globalForDb = globalThis as {
  __advoc8Connection?: { url: string; pool: Pool; db: Database }
}

/**
 * The shared database connection, opened on first use and again when
 * `DATABASE_URL` changes, as it does in development when switching branches.
 */
export function getDb(): Database {
  const url = parseEnv(dbEnvSchema).DATABASE_URL
  const current = globalForDb.__advoc8Connection
  if (current?.url === url) return current.db

  void current?.pool.end()
  const pool = new Pool({ connectionString: url })
  const db = drizzle(pool, { schema })
  globalForDb.__advoc8Connection = { url, pool, db }
  return db
}
