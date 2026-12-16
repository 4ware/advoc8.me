/**
 * Fails when the tests cover less of the app than before. Bun's own threshold
 * applies to every single file, this one to all of them together.
 *
 * Files that no test loads are missing from bun's report. Their lines count as
 * not covered, so new code without any test lowers the result too.
 */
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"

/** Percent, just below what was measured. Raise them when coverage grows. */
export const floors = { lines: 90.5, functions: 88 }

const isTest = (file: string) => /\.test\.tsx?$/.test(file) || /^tests\//.test(file)

/** `sources` are the files of the app with their content. */
export function sumCoverage(report: string, sources: Record<string, string> = {}) {
  const loaded = new Set<string>()
  const sum = { LF: 0, LH: 0, FNF: 0, FNH: 0 }
  for (const record of report.split("end_of_record")) {
    const file = record.match(/^SF:(.+)$/m)?.[1]
    if (!file || isTest(file)) continue
    loaded.add(file)
    for (const key of Object.keys(sum) as Array<keyof typeof sum>) {
      sum[key] += Number(record.match(new RegExp(`^${key}:(\\d+)$`, "m"))?.[1] ?? 0)
    }
  }
  for (const [file, content] of Object.entries(sources)) {
    if (!loaded.has(file)) sum.LF += content.split("\n").filter((line) => line.trim()).length
  }
  if (!sum.LH || !sum.FNF) throw new Error("The coverage report is empty")
  return { lines: (sum.LH / sum.LF) * 100, functions: (sum.FNH / sum.FNF) * 100 }
}

export const findGaps = (covered: ReturnType<typeof sumCoverage>) =>
  (Object.keys(floors) as Array<keyof typeof floors>).filter((key) => covered[key] < floors[key])

function readSources() {
  const folders = ["app", "components", "features", "hooks", "lib"]
  const files = execFileSync("git", ["ls-files", "--", ...folders], { encoding: "utf8" })
    .split("\n")
    .filter((file) => /\.tsx?$/.test(file) && !/\.(test|e2e|d)\.tsx?$/.test(file))
  return Object.fromEntries(files.map((file) => [file, readFileSync(file, "utf8")]))
}

if (import.meta.main) {
  const covered = sumCoverage(readFileSync("coverage/lcov.info", "utf8"), readSources())
  const gaps = findGaps(covered)
  for (const key of ["lines", "functions"] as const) {
    const result = gaps.includes(key) ? "too low" : "ok"
    console.log(`${key}: ${covered[key].toFixed(2)}%, at least ${floors[key]}%: ${result}`)
  }
  if (gaps.length) process.exit(1)
}
