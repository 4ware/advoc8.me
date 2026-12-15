import { describe, expect, test } from "bun:test"
import {
  countWorkdays,
  getBuckets,
  getRange,
  getYearBefore,
  untilToday,
} from "@/features/controlling/lib/period"

test("finds months, quarters and years", () => {
  expect(getRange("month", "2026-02-14")).toEqual({ from: "2026-02-01", to: "2026-02-28" })
  expect(getRange("last-month", "2026-01-31")).toEqual({ from: "2025-12-01", to: "2025-12-31" })
  expect(getRange("quarter", "2026-12-15")).toEqual({ from: "2026-10-01", to: "2026-12-31" })
  expect(getRange("last-quarter", "2026-02-14")).toEqual({ from: "2025-10-01", to: "2025-12-31" })
  expect(getRange("year", "2026-02-14")).toEqual({ from: "2026-01-01", to: "2026-12-31" })
  expect(getRange("last-year", "2026-02-14")).toEqual({ from: "2025-01-01", to: "2025-12-31" })
  expect(untilToday(getRange("year", "2026-02-14"), "2026-02-14").to).toBe("2026-02-14")
})

describe("a year earlier", () => {
  test("has the same days, or whole months", () => {
    expect(getYearBefore({ from: "2026-01-01", to: "2026-02-14" })).toEqual({
      from: "2025-01-01",
      to: "2025-02-14",
    })
    expect(getYearBefore({ from: "2025-02-01", to: "2025-02-28" })).toEqual({
      from: "2024-02-01",
      to: "2024-02-29",
    })
  })
  test("does not exist for more than a year", () => {
    expect(getYearBefore({ from: "2025-01-01", to: "2025-12-31" })).not.toBeNull()
    expect(getYearBefore({ from: "2025-01-01", to: "2026-01-01" })).toBeNull()
  })
})

test("shows months, and years if there are too many", () => {
  expect(getBuckets({ from: "2025-11-20", to: "2026-01-05" })).toEqual({
    unit: "month",
    keys: ["2025-11", "2025-12", "2026-01"],
  })
  expect(getBuckets({ from: "2025-01-01", to: "2026-12-31" }).keys).toHaveLength(24)
  expect(getBuckets({ from: "2024-12-31", to: "2026-12-31" })).toEqual({
    unit: "year",
    keys: ["2024", "2025", "2026"],
  })
})

test("counts workdays without weekends and national holidays", () => {
  // 25 December is a Friday, 1 January a Friday, too.
  expect(countWorkdays({ from: "2026-12-21", to: "2027-01-03" })).toBe(8)
  expect(countWorkdays({ from: "2026-12-15", to: "2026-12-14" })).toBe(0)
})
