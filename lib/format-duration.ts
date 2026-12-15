/** `1:05 Std.` for 65 minutes. */
export const formatDuration = (minutes: number) =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")} Std.`

/** Reads `1:30`, `1,5` (hours) or `90` (minutes); null if it is no duration. */
export function parseDuration(text: string) {
  const value = text.trim()
  const clock = /^(\d{1,2}):([0-5]\d)$/.exec(value)
  if (clock) return Number(clock[1]) * 60 + Number(clock[2])
  if (/^\d{1,2},\d{1,2}$/.test(value)) return Math.round(Number(value.replace(",", ".")) * 60)
  return /^\d{1,4}$/.test(value) ? Number(value) : null
}
