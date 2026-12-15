import { describe, expect, test } from "bun:test"
import { calculateDeadline, formatPeriod, suggestReminder, type Calculation } from "./deadline-calculator"
import { getEaster, getHoliday, getHolidays } from "./holidays"

describe("holidays", () => {
  test("knows Easter", () => {
    expect([2024, 2025, 2026, 2027, 2038].map(getEaster)).toEqual([
      "2024-03-31",
      "2025-04-20",
      "2026-04-05",
      "2027-03-28",
      "2038-04-25",
    ])
  })

  test("depends on the state", () => {
    expect(getHolidays(2026, "").size).toBe(9)
    expect(getHoliday("2026-06-04", "BY")).toBe("Fronleichnam")
    expect(getHoliday("2026-06-04", "BE")).toBeUndefined()
    expect(getHoliday("2026-03-08", "BE")).toBe("Internationaler Frauentag")
    // Only in parts of Bavaria, so it must not extend a deadline.
    expect(getHoliday("2026-08-15", "BY")).toBeUndefined()
  })

  test("finds Buß- und Bettag", () => {
    for (const day of ["2023-11-22", "2024-11-20", "2025-11-19", "2026-11-18"]) {
      expect(getHoliday(day, "SN")).toBe("Buß- und Bettag")
    }
  })
})

describe("calculateDeadline", () => {
  const end = (eventOn: string, amount: number, unit: Calculation["unit"], state: Calculation["state"] = "") =>
    calculateDeadline({ eventOn, amount, unit, state })

  test.each([
    // The day of the event doesn't count.
    ["2026-12-01", 2, "weeks", "", "2026-12-15", null],
    ["2026-12-01", 10, "days", "", "2026-12-11", null],
    // No such day in February.
    ["2025-01-31", 1, "months", "", "2025-02-28", null],
    // Ends on a Saturday.
    ["2026-11-12", 1, "months", "", "2026-12-14", "Samstag"],
    // Good Friday, followed by the Easter weekend and Easter Monday.
    ["2026-03-20", 2, "weeks", "", "2026-04-07", "Karfreitag"],
    // 25 December is a Friday.
    ["2026-11-25", 1, "months", "", "2026-12-28", "1. Weihnachtstag"],
    // Holidays of one state only.
    ["2026-05-21", 2, "weeks", "NW", "2026-06-05", "Fronleichnam"],
    ["2026-05-21", 2, "weeks", "BE", "2026-06-04", null],
    // Into the new year.
    ["2026-12-18", 2, "weeks", "", "2027-01-04", "Neujahr"],
  ] as const)("%s + %d %s (%s) ends on %s", (eventOn, amount, unit, state, dueOn, reason) => {
    expect(end(eventOn, amount, unit, state)).toMatchObject({ dueOn, movedBecause: reason })
  })

  test("names the period", () => {
    expect(formatPeriod({ amount: 1, unit: "months" })).toBe("1 Monat")
    expect(formatPeriod({ amount: 2, unit: "weeks" })).toBe("2 Wochen")
  })

  test("suggests an early warning on a workday", () => {
    const month: Calculation = { eventOn: "2026-11-14", amount: 1, unit: "months", state: "" }
    expect(suggestReminder(month, "2026-12-14")).toBe("2026-12-07")
    // Good Friday and the days before are no use: 3 April 2026 is a holiday.
    expect(suggestReminder(month, "2026-04-10")).toBe("2026-04-02")
    expect(suggestReminder({ ...month, amount: 1, unit: "weeks" }, "2026-12-16")).toBe("2026-12-11")
  })
})
