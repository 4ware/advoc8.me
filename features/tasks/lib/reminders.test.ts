import { describe, expect, test } from "bun:test"
import { describeNotices, getRecipients, getStage } from "./reminders"

const today = "2026-12-15"
const item = (dueOn: string, more: object = {}) => ({
  kind: "deadline" as const,
  dueOn,
  reminderOn: null,
  ...more,
})

describe("getStage", () => {
  test("follows the dates", () => {
    expect(getStage(item("2026-12-20"), today)).toBeNull()
    expect(getStage(item("2026-12-20", { reminderOn: "2026-12-16" }), today)).toBeNull()
    expect(getStage(item("2026-12-20", { reminderOn: "2026-12-14" }), today)).toEqual({
      stage: "reminder",
      onDay: "2026-12-14",
    })
    expect(getStage(item(today), today)?.stage).toBe("due")
  })

  test("repeats overdue deadlines daily, others once, appointments never", () => {
    expect(getStage(item("2026-12-10"), today)).toEqual({ stage: "overdue", onDay: today })
    expect(getStage({ ...item("2026-12-10"), kind: "task" }, today)).toEqual({
      stage: "overdue",
      onDay: "2026-12-10",
    })
    expect(getStage({ ...item("2026-12-10"), kind: "appointment" }, today)).toBeNull()
  })
})

describe("getRecipients", () => {
  const person = (userId: string, isManager: boolean) => ({
    userId,
    name: userId,
    email: `${userId}@advoc8.test`,
    isManager,
  })
  const team = [person("owner", true), person("lukas", false), person("anna", false)]
  const names = (kind: "deadline" | "task", assigneeUserId: string | null, stage: "reminder" | "due" | "overdue") =>
    getRecipients({ kind, assigneeUserId }, stage, team).people.map(({ userId }) => userId)

  test("escalates to managers when it gets serious", () => {
    expect(names("deadline", "lukas", "reminder")).toEqual(["lukas"])
    expect(names("deadline", "lukas", "due")).toEqual(["owner", "lukas"])
    expect(names("task", "lukas", "due")).toEqual(["lukas"])
    expect(names("task", "lukas", "overdue")).toEqual(["owner", "lukas"])
  })

  test("falls back to managers without a responsible person in the team", () => {
    expect(names("deadline", null, "reminder")).toEqual(["owner"])
    expect(names("deadline", "left", "reminder")).toEqual(["owner"])
  })
})

test("describes notices without any details", () => {
  expect(
    describeNotices([
      { kind: "deadline", stage: "due" },
      { kind: "deadline", stage: "due" },
      { kind: "task", stage: "due" },
      { kind: "deadline", stage: "overdue" },
    ])
  ).toEqual(["Überfällig: 1 Frist", "Heute fällig: 2 Fristen, 1 weiterer Eintrag"])
})
