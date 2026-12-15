import { expect, test } from "bun:test"
import { formatDate, formatDateTime } from "./format-date"

test("shows dates and times the German way, in German time", () => {
  expect(formatDate("2026-05-01")).toBe("01.05.2026")
  expect(formatDate(Date.UTC(2026, 11, 31, 23, 30))).toBe("01.01.2027")
  expect(formatDateTime(Date.UTC(2026, 6, 1, 10, 5))).toBe("01.07.2026, 12:05")
})
