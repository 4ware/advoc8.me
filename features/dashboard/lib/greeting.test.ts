import { describe, expect, test } from "bun:test"
import { getGreeting, getInitials } from "./greeting"

describe("getGreeting", () => {
  test.each([
    ["2026-12-14T05:00:00Z", "Guten Morgen"],
    ["2026-12-14T11:00:00Z", "Guten Tag"],
    ["2026-12-14T17:00:00Z", "Guten Abend"],
    ["2026-07-14T03:30:00Z", "Guten Morgen"],
  ])("%s in Berlin → %s", (now, greeting) => {
    expect(getGreeting(new Date(now)).greeting).toBe(greeting)
  })

  test("uses the German date, even when UTC is still a day behind", () => {
    expect(getGreeting(new Date("2026-12-13T23:30:00Z")).date).toBe("Montag, 14. Dezember")
  })
})

test.each([
  ["Julia Meyer", "JM"],
  ["Dr. Anna von Berg", "DB"],
  ["Julia", "J"],
])("initials of %s", (name, initials) => expect(getInitials(name)).toBe(initials))
