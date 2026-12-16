import { expect, test } from "bun:test"
import { sql } from "drizzle-orm"
import { organization, user } from "@/lib/db/schema"
import { createSeparateTestDb, createTestDb } from "@/tests/db"

test("every test starts with empty tables", async () => {
  const db = await createTestDb()
  await db.insert(user).values({ id: "u1", name: "Julia", email: "julia@advoc8.test" })
  await db
    .insert(organization)
    .values({ id: "o1", name: "Westend", slug: "westend", createdAt: new Date() })

  const next = await createTestDb()
  const { rows } = await next.execute<{ name: string }>(
    sql`select tablename as name from pg_tables where schemaname = 'public'`
  )
  expect(rows.length).toBeGreaterThan(40)
  for (const { name } of rows) {
    const found = await next.execute(sql`select 1 from ${sql.identifier(name)} limit 1`)
    expect({ name, rows: found.rows.length }).toEqual({ name, rows: 0 })
  }
})

test("a separate database leaves the shared one alone", async () => {
  const db = await createTestDb()
  const separate = await createSeparateTestDb()
  await separate.execute(sql`drop table member cascade`)
  await separate.insert(user).values({ id: "u1", name: "Julia", email: "julia@advoc8.test" })

  expect(await db.$count(user)).toBe(0)
  expect((await db.execute(sql`select 1 from member`)).rows).toHaveLength(0)
}, 20_000) // Starts a database of its own.
