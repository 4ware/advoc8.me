import { expect, test } from "bun:test"
import { formatMoney, parseMoney, toMoneyInput } from "./money"

test.each([
  ["1.234,50", 123450],
  ["1234,5", 123450],
  ["1234", 123400],
  ["1.234", 123400],
  ["12.50", 1250],
  [" 19,99 €", 1999],
  ["0,07", 7],
])("reads %s", (text, cents) => {
  expect(parseMoney(text)).toBe(cents)
})

test.each(["", "abc", "1,234", "1.23.4", "-5", "1,2,3", "12.5"])("refuses %p", (text) => {
  expect(parseMoney(text)).toBeNull()
})

test("writes amounts the German way", () => {
  expect(formatMoney(123450).replace(/\s/g, " ")).toBe("1.234,50 €")
  expect(parseMoney(toMoneyInput(123407))).toBe(123407)
})
