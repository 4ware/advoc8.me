// Units a spreadsheet can calculate with.
export const toEuros = (cents: number | null) => (cents === null ? null : cents / 100)
export const toHours = (minutes: number | null) =>
  minutes === null ? null : Math.round((minutes / 60) * 100) / 100
