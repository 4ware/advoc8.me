/**
 * Fails when the tests cover less of the app than before. Bun's own threshold
 * applies to every single file, this one to all of them together.
 *
 * Files that no test loads are missing from the report and not counted.
 */
import { readFileSync } from "node:fs"

/** Percent, just below what was measured. Raise them when coverage grows. */
export const floors = { lines: 93, functions: 88 }

const isTest = (file: string) => /\.test\.tsx?$/.test(file) || /^tests\//.test(file)

export function sumCoverage(report: string) {
  const sum = { LF: 0, LH: 0, FNF: 0, FNH: 0 }
  for (const record of report.split("end_of_record")) {
    const file = record.match(/^SF:(.+)$/m)?.[1]
    if (!file || isTest(file)) continue
    for (const key of Object.keys(sum) as Array<keyof typeof sum>) {
      sum[key] += Number(record.match(new RegExp(`^${key}:(\\d+)$`, "m"))?.[1] ?? 0)
    }
  }
  if (!sum.LF || !sum.FNF) throw new Error("The coverage report is empty")
  return { lines: (sum.LH / sum.LF) * 100, functions: (sum.FNH / sum.FNF) * 100 }
}

export const findGaps = (covered: ReturnType<typeof sumCoverage>) =>
  (Object.keys(floors) as Array<keyof typeof floors>).filter((key) => covered[key] < floors[key])

if (import.meta.main) {
  const covered = sumCoverage(readFileSync("coverage/lcov.info", "utf8"))
  const gaps = findGaps(covered)
  for (const key of ["lines", "functions"] as const) {
    const result = gaps.includes(key) ? "too low" : "ok"
    console.log(`${key}: ${covered[key].toFixed(2)}%, at least ${floors[key]}%: ${result}`)
  }
  if (gaps.length) process.exit(1)
}
