import { expect, test } from "bun:test"
import { getTicks } from "@/features/controlling/lib/chart-scale"

test("finds round steps around all values", () => {
  expect(getTicks([0, 37_000])).toEqual([0, 10_000, 20_000, 30_000, 40_000])
  expect(getTicks([-500, 900])).toEqual([-500, 0, 500, 1000])
  expect(getTicks([0, 0])).toEqual([0])
  expect(getTicks([])).toEqual([0])
})
