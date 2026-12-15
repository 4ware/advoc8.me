import { expect, test } from "bun:test"
import { getDashboardSection } from "./sections"

test("falls back to the overview", () => {
  expect(getDashboardSection("cases").label).toBe("Akten")
  for (const value of [undefined, "", "unknown", ["cases"]]) {
    expect(getDashboardSection(value).id).toBe("overview")
  }
})
