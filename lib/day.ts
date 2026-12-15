/** Days as `YYYY-MM-DD`. They sort and compare correctly as text. */
const toDate = (day: string) => new Date(`${day}T00:00:00Z`)
const toDay = (date: Date) => date.toISOString().slice(0, 10)

export function addDays(day: string, amount: number) {
  const date = toDate(day)
  date.setUTCDate(date.getUTCDate() + amount)
  return toDay(date)
}

/** The same day some months later, or the last one if that month is shorter. */
export function addMonths(day: string, amount: number) {
  const date = toDate(day)
  const dayOfMonth = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + amount)
  const lastDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)
  ).getUTCDate()
  date.setUTCDate(Math.min(dayOfMonth, lastDay))
  return toDay(date)
}

/** 1 is Monday, 7 is Sunday. */
export const getWeekday = (day: string) => toDate(day).getUTCDay() || 7
