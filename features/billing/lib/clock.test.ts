import { expect, test } from "bun:test"
import { formatClock, getSeconds, toMinutes } from "./clock"

const timer = { caseId: "k1", caseReference: "1/26", caseTitle: "", seconds: 60, isRunning: true }

test("formats hours, minutes and seconds", () => {
  expect(formatClock(3909)).toBe("1:05:09")
  expect(formatClock(0)).toBe("0:00:00")
})

test("only running timers go on", () => {
  expect(getSeconds(timer, 1000, 6500)).toBe(65)
  expect(getSeconds({ ...timer, isRunning: false }, 1000, 6500)).toBe(60)
  // A clock set back must not shorten the time.
  expect(getSeconds(timer, 6500, 1000)).toBe(60)
})

test("started minutes count", () => {
  expect([0, 60, 61, 999_999].map(toMinutes)).toEqual([1, 1, 2, 1440])
})
