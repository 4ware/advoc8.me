import { expect, test } from "bun:test"
import { addDays, addMonths, getWeekday } from "./day"

test("calculates with days", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01")
  expect(addDays("2028-03-01", -1)).toBe("2028-02-29")
  expect(addMonths("2026-01-31", 1)).toBe("2026-02-28")
  expect(addMonths("2026-02-28", 1)).toBe("2026-03-28")
  expect(addMonths("2026-11-30", 3)).toBe("2027-02-28")
  expect(getWeekday("2026-12-14")).toBe(1)
  expect(getWeekday("2026-12-20")).toBe(7)
})
