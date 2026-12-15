import { PGlite } from "@electric-sql/pglite"
import { drizzle } from "drizzle-orm/pglite"
import { migrate } from "drizzle-orm/pglite/migrator"
import * as schema from "@/lib/db/schema"

/** Empty in-memory Postgres with all migrations applied. */
export async function createTestDb() {
  const db = drizzle(new PGlite(), { schema })
  await migrate(db, { migrationsFolder: "drizzle" })
  return db
}
