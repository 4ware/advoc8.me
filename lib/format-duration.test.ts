import { expect, test } from "bun:test"
import { formatDuration, parseDuration } from "./format-duration"

test.each([
  ["1:30", 90],
  ["0:06", 6],
  ["1,5", 90],
  ["0,25", 15],
  ["90", 90],
  ["1:75", null],
  ["", null],
  ["eine Stunde", null],
])("reads %p", (text, minutes) => {
  expect(parseDuration(text)).toBe(minutes)
})

test("formats hours and minutes", () => {
  expect(formatDuration(65)).toBe("1:05 Std.")
})
