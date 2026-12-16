import { PGlite } from "@electric-sql/pglite"
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm"
import { sql } from "drizzle-orm"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import type { Database } from "@/lib/db"
import * as schema from "@/lib/db/schema"

/**
 * A new in-memory Postgres with all migrations applied. Takes most of a second,
 * so only for tests that change the schema; all others use `createTestDb()`.
 */
export async function createSeparateTestDb(): Promise<Database> {
  const db = drizzle(new PGlite({ extensions: { pg_trgm } }), { schema })
  await migrate(db, { migrationsFolder: "drizzle" })
  return db as unknown as Database
}

async function start() {
  const db = await createSeparateTestDb()
  const { rows } = await db.execute<{ names: string }>(
    sql`select string_agg(format('%I.%I', schemaname, tablename), ', ') as names
        from pg_tables where schemaname = 'public'`
  )
  return { db, tables: rows[0].names }
}

// On globalThis, so all test files of a process share it. Started on import,
// because a slow start would count towards the time limit of the first test.
const shared = globalThis as { __advoc8TestDb?: ReturnType<typeof start> }
const { db, tables } = await (shared.__advoc8TestDb ??= start())

/**
 * Empty in-memory Postgres with all migrations applied. Every call empties the
 * same database, so only the latest one may be in use.
 */
export async function createTestDb(): Promise<Database> {
  await db.execute(sql.raw(`truncate ${tables} restart identity cascade`))
  return db
}
