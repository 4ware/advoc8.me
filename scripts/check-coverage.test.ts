import { expect, test } from "bun:test"
import { findGaps, sumCoverage } from "./check-coverage"

const record = (file: string, lines: [number, number], functions: [number, number]) =>
  `TN:\nSF:${file}\nFNF:${functions[1]}\nFNH:${functions[0]}\nLF:${lines[1]}\nLH:${lines[0]}\nend_of_record\n`

test("adds up all files except tests", () => {
  const report =
    record("lib/a.ts", [90, 100], [1, 4]) +
    record("lib/b.ts", [10, 100], [3, 4]) +
    record("lib/a.test.ts", [500, 500], [50, 50]) +
    record("tests/db.ts", [500, 500], [50, 50])
  expect(sumCoverage(report)).toEqual({ lines: 50, functions: 50 })
})

test("counts files that no test loads as not covered", () => {
  const report = record("lib/a.ts", [90, 90], [1, 1])
  const sources = { "lib/a.ts": "loaded\n".repeat(90), "lib/new.ts": "code\n\n".repeat(10) }
  expect(sumCoverage(report, sources)).toEqual({ lines: 90, functions: 100 })
})

test("fails below a floor and for an empty report", () => {
  expect(findGaps({ lines: 100, functions: 100 })).toEqual([])
  expect(findGaps({ lines: 1, functions: 100 })).toEqual(["lines"])
  expect(() => sumCoverage("")).toThrow("empty")
})
