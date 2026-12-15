import { expect, test } from "bun:test"
import { toCsv } from "@/lib/csv"

test("writes what a German spreadsheet reads", () => {
  expect(toCsv([["Akte", "Honorar"], ["1/26", 1234.5], ["2/26", -3], ["3/26", null]])).toBe(
    "Akte;Honorar\r\n1/26;1234,5\r\n2/26;-3\r\n3/26;"
  )
  expect(toCsv([['Müller; "Nord"']])).toBe('"Müller; ""Nord"""')
})

test("never lets a name run as a formula", () => {
  expect(toCsv([["=SUM(A1)", "-1+2", "@x"]])).toBe("'=SUM(A1);'-1+2;'@x")
})
