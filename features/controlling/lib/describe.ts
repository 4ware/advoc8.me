import type { Range } from "@/features/controlling/types/controlling"
import { formatDate } from "@/lib/format-date"
import { formatMoney } from "@/lib/money"

export const formatHours = (minutes: number) =>
  `${(minutes / 60).toLocaleString("de-DE", { maximumFractionDigits: 1 })} Std.`
/** A dash for what can't be known; never a zero. */
export const orDash = (text: string | null) => text ?? "–"
export const moneyOrDash = (cents: number | null) =>
  orDash(cents === null ? null : formatMoney(cents))
export const percentOrDash = (percent: number | null) =>
  orDash(percent === null ? null : `${percent} %`)
export const daysOrDash = (days: number | null) =>
  orDash(days === null ? null : `${days} ${days === 1 ? "Tag" : "Tage"}`)

export const formatRange = ({ from, to }: Range) => `${formatDate(from)} bis ${formatDate(to)}`

const monthFormat = new Intl.DateTimeFormat("de-DE", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})
const shortMonthFormat = new Intl.DateTimeFormat("de-DE", { month: "short", timeZone: "UTC" })
/** `März 2026` for `2026-03`; a year stays as it is. */
export const formatBucket = (key: string) =>
  key.length === 4 ? key : monthFormat.format(new Date(`${key}-01`))
export const formatShortBucket = (key: string) =>
  key.length === 4 ? key : shortMonthFormat.format(new Date(`${key}-01`))

/** In percent, with the direction in words for screen readers and print. */
export function describeChange(current: number, previous: number | null) {
  if (previous === null) return null
  if (previous <= 0) return "Im Vorjahreszeitraum kein Umsatz"
  const percent = Math.round(((current - previous) / previous) * 100)
  if (!percent) return "Wie im Vorjahreszeitraum"
  return `${Math.abs(percent)} % ${percent > 0 ? "mehr" : "weniger"} als im Vorjahreszeitraum`
}
