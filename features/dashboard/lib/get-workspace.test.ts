import { expect, test } from "bun:test"
import type { Database } from "@/lib/db"
import { member, organization, user } from "@/lib/db/schema"
import { createTestDb } from "@/tests/db"
import { getWorkspace } from "./get-workspace"

test("returns only a Kanzlei the user belongs to", async () => {
  const testDb = await createTestDb()
  const db = testDb as unknown as Database
  const createdAt = new Date()
  await testDb.insert(user).values([
    { id: "u1", name: "Julia", email: "julia@advoc8.test" },
    { id: "u2", name: "Lukas", email: "lukas@advoc8.test" },
  ])
  await testDb.insert(organization).values({ id: "o1", name: "Westend", slug: "westend", createdAt })
  await testDb
    .insert(member)
    .values({ id: "m1", userId: "u1", organizationId: "o1", role: "owner", createdAt })

  expect(await getWorkspace("u1", "o1", db)).toEqual({
    id: "o1",
    name: "Westend",
    role: "owner",
    canManageTeam: true,
  })
  expect(await getWorkspace("u2", "o1", db)).toBeNull()
  expect(await getWorkspace("u1", null, db)).toBeNull()
})
