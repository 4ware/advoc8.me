import { describe, expect, test } from "bun:test"
import { getRetainedUntil, getRetentionCutoff, getToday, isDeletable } from "./retention"

describe("retention", () => {
  test("lasts six years from the end of the year", () => {
    expect(getRetainedUntil("2020-01-02")).toBe("2026-12-31")
    expect(getRetainedUntil("2020-12-31")).toBe("2026-12-31")
    expect(getRetainedUntil(null)).toBeNull()
  })

  test("ends on the first day after it", () => {
    const ended = { status: "ended", endedOn: "2020-06-30" } as const
    expect(isDeletable(ended, "2026-12-31")).toBe(false)
    expect(isDeletable(ended, "2027-01-01")).toBe(true)
    expect(ended.endedOn < getRetentionCutoff("2026-12-31")).toBe(false)
    expect(ended.endedOn < getRetentionCutoff("2027-01-01")).toBe(true)
  })

  test("protects active mandates, not inquiries", () => {
    expect(isDeletable({ status: "active", endedOn: null })).toBe(false)
    expect(isDeletable({ status: "prospect", endedOn: null })).toBe(true)
  })

  test("uses the German day", () => {
    expect(getToday(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01")
  })
})
