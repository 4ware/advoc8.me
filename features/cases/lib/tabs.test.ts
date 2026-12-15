import { expect, test } from "bun:test"
import { getCaseTab } from "./tabs"

test("falls back to the overview", () => {
  expect(getCaseTab("parties")).toBe("parties")
  for (const value of [undefined, "", "unknown", ["parties"]]) {
    expect(getCaseTab(value)).toBe("overview")
  }
})
