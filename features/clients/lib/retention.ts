import type { ClientStatus } from "@/features/clients/types/client"

/**
 * Lawyers keep their files for six years, counted from the end of the calendar
 * year in which the mandate ended (§ 50 Abs. 1 BRAO).
 */
export const RETENTION_YEARS = 6

/** Today as `YYYY-MM-DD` in Germany. */
export function getToday(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(now)
}

/** The last day on which the file has to be kept. */
export function getRetainedUntil(endedOn: string | null) {
  return endedOn ? `${Number(endedOn.slice(0, 4)) + RETENTION_YEARS}-12-31` : null
}

/** Mandates ended before this day are past their retention period. */
export const getRetentionCutoff = (today = getToday()) =>
  `${Number(today.slice(0, 4)) - RETENTION_YEARS}-01-01`

/** Inquiries never became a mandate, so nothing obliges us to keep them. */
export function isDeletable(
  { status, endedOn }: { status: ClientStatus; endedOn: string | null },
  today = getToday()
) {
  if (status === "prospect") return true
  const retainedUntil = getRetainedUntil(endedOn)
  return status === "ended" && retainedUntil !== null && today > retainedUntil
}
