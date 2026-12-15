import type { Range } from "@/features/controlling/types/controlling"
import { isWorkday } from "@/features/tasks/lib/holidays"
import { addDays, addMonths } from "@/lib/day"

export const periods = [
  "month",
  "last-month",
  "quarter",
  "last-quarter",
  "year",
  "last-year",
  "all",
  "custom",
] as const
export type Period = (typeof periods)[number]
export const periodLabels: Record<Period, string> = {
  month: "Dieser Monat",
  "last-month": "Letzter Monat",
  quarter: "Dieses Quartal",
  "last-quarter": "Letztes Quartal",
  year: "Dieses Jahr",
  "last-year": "Letztes Jahr",
  all: "Gesamter Zeitraum",
  custom: "Eigener Zeitraum",
}

/** Before any record there could be. */
const BEGINNING = "2000-01-01"

const months = (start: string, count: number): Range => ({
  from: start,
  to: addDays(addMonths(start, count), -1),
})

export function getRange(period: Exclude<Period, "custom">, today: string): Range {
  const month = `${today.slice(0, 7)}-01`
  const quarter = addMonths(month, -((Number(today.slice(5, 7)) - 1) % 3))
  const year = `${today.slice(0, 4)}-01-01`
  switch (period) {
    case "month":
      return months(month, 1)
    case "last-month":
      return months(addMonths(month, -1), 1)
    case "quarter":
      return months(quarter, 3)
    case "last-quarter":
      return months(addMonths(quarter, -3), 3)
    case "year":
      return months(year, 12)
    case "last-year":
      return months(addMonths(year, -12), 12)
    case "all":
      return { from: BEGINNING, to: today }
  }
}

/** Nothing happens after today, so running periods are compared only up to it. */
export const untilToday = ({ from, to }: Range, today: string): Range => ({
  from,
  to: to > today ? today : to,
})

/** The same days a year earlier; null for more than a year. */
export function getYearBefore({ from, to }: Range): Range | null {
  if (to >= addMonths(from, 12)) return null
  const isMonthEnd = addDays(to, 1).endsWith("-01")
  return {
    from: addMonths(from, -12),
    // The whole February, also in a leap year.
    to: isMonthEnd ? addDays(addMonths(addDays(to, 1), -12), -1) : addMonths(to, -12),
  }
}

/** Every month, or every year if there would be more than 24 months. */
export function getBuckets({ from, to }: Range) {
  if (from > to) return { unit: "month" as const, keys: [] }
  const keys: string[] = []
  if (to < addMonths(`${from.slice(0, 7)}-01`, 24)) {
    for (let day = `${from.slice(0, 7)}-01`; day <= to; day = addMonths(day, 1)) {
      keys.push(day.slice(0, 7))
    }
    return { unit: "month" as const, keys }
  }
  for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year++) {
    keys.push(String(year))
  }
  return { unit: "year" as const, keys }
}

/** Monday to Friday without the holidays that apply in all of Germany. */
export function countWorkdays({ from, to }: Range) {
  let count = 0
  for (let day = from; day <= to; day = addDays(day, 1)) if (isWorkday(day, "")) count++
  return count
}
