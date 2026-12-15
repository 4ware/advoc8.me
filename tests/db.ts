import { PGlite } from "@electric-sql/pglite"
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import type { Database } from "@/lib/db"
import * as schema from "@/lib/db/schema"

/** Empty in-memory Postgres with all migrations applied. */
export async function createTestDb(): Promise<Database> {
  const db = drizzle(new PGlite({ extensions: { pg_trgm } }), { schema })
  await migrate(db, { migrationsFolder: "drizzle" })
  return db as unknown as Database
}
