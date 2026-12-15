import { addDays, addMonths, getWeekday } from "@/lib/day"

/** `YYYY-MM` from the address, or the current month. */
export const getMonth = (value: unknown, today: string) =>
  typeof value === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(value) ? value : today.slice(0, 7)

/** The full weeks, Monday to Sunday, that cover a month. */
export function getMonthDays(month: string) {
  const first = `${month}-01`
  const last = addDays(addMonths(first, 1), -1)
  const start = addDays(first, 1 - getWeekday(first))
  const end = addDays(last, 7 - getWeekday(last))
  const days = []
  for (let day = start; day <= end; day = addDays(day, 1)) days.push(day)
  return days
}

export const moveMonth = (month: string, amount: number) =>
  addMonths(`${month}-01`, amount).slice(0, 7)
