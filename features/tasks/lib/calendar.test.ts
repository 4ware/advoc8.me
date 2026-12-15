import { expect, test } from "bun:test"
import { emptyTask, type Task } from "@/features/tasks/types/task"
import { getMonth, getMonthDays, moveMonth } from "./calendar"
import { groupTasks } from "./group-tasks"

test("shows full weeks", () => {
  const days = getMonthDays("2026-12")
  expect([days[0], days[days.length - 1], days.length]).toEqual(["2026-11-30", "2027-01-03", 35])
  // February 2027 starts on a Monday and ends on a Sunday.
  expect(getMonthDays("2027-02")).toHaveLength(28)
  expect(moveMonth("2026-12", 1)).toBe("2027-01")
  expect(moveMonth("2026-01", -1)).toBe("2025-12")
})

test("falls back to the current month", () => {
  expect(getMonth("2027-02", "2026-12-15")).toBe("2027-02")
  for (const value of [undefined, "2026-13", "x", ["2027-02"]]) {
    expect(getMonth(value, "2026-12-15")).toBe("2026-12")
  }
})

test("groups by urgency", () => {
  const item = (dueOn: string, kind: Task["kind"] = "task") =>
    ({ ...emptyTask, kind, dueOn, status: "open" }) as Task
  const groups = groupTasks(
    [item("2026-12-01"), item("2026-12-01", "appointment"), item("2026-12-15"), item("2026-12-22"), item("2026-12-23")],
    "2026-12-15"
  )
  expect(groups.map(({ title, tasks }) => [title, tasks.length])).toEqual([
    ["Überfällig", 1],
    ["Heute", 1],
    ["Nächste sieben Tage", 1],
    ["Später", 1],
    ["Vergangene Termine", 1],
  ])
})
