import { expect, test } from "bun:test"
import { getViewHref, parseView } from "@/features/controlling/lib/view"

const today = "2026-12-15"
const year = { from: "2026-01-01", to: "2026-12-31" }

test("reads tab and period from the address and writes them back", () => {
  const custom = { tab: "time", period: "custom", from: "2026-03-05", to: "2026-04-01" }
  const view = parseView(custom, today)
  expect(view).toEqual({
    tab: "time",
    period: "custom",
    range: { from: "2026-03-05", to: "2026-04-01" },
  })
  expect(getViewHref(view)).toBe(
    "/controlling?tab=time&period=custom&from=2026-03-05&to=2026-04-01"
  )
})

test("falls back to this year's revenue", () => {
  const fallback = { tab: "revenue" as const, period: "year" as const, range: year }
  expect(parseView({}, today)).toEqual(fallback)
  expect(parseView({ tab: "x", period: ["a", "b"] }, today)).toEqual(fallback)
  expect(parseView({ period: "custom", from: "2026-05-01", to: "2026-04-01" }, today)).toEqual(fallback)
})
