import { afterEach, expect, test } from "bun:test"
import { getDb } from "."

const original = process.env.DATABASE_URL
afterEach(() => {
  if (original === undefined) delete process.env.DATABASE_URL
  else process.env.DATABASE_URL = original
})

// Pools connect on the first query, so nothing is contacted here.
test("keeps one connection until DATABASE_URL changes", () => {
  process.env.DATABASE_URL = "postgres://user@one.invalid/db"
  const first = getDb()
  expect(getDb()).toBe(first)

  process.env.DATABASE_URL = "postgres://user@two.invalid/db"
  expect(getDb()).not.toBe(first)
})
