import type { AgeGroup, CaseFigures, Person } from "@/features/controlling/types/controlling"

export const sum = <T>(rows: T[], get: (row: T) => number) =>
  rows.reduce((total, row) => total + get(row), 0)

/** Null as soon as one part is unknown: a partial sum would look like the whole. */
const sumKnown = <T>(rows: T[], get: (row: T) => number | null) =>
  rows.some((row) => get(row) === null) ? null : sum(rows, (row) => get(row) ?? 0)

export const getAgeGroup = (daysOverdue: number): AgeGroup =>
  daysOverdue <= 0
    ? "current"
    : daysOverdue <= 30
      ? "days30"
      : daysOverdue <= 60
        ? "days60"
        : daysOverdue <= 90
          ? "days90"
          : "older"

type Sums = Pick<
  CaseFigures,
  "minutes" | "billableMinutes" | "fees" | "cost" | "unbilled" | "advances"
>
export const addUp = (rows: Sums[]): Sums => ({
  minutes: sum(rows, (row) => row.minutes),
  billableMinutes: sum(rows, (row) => row.billableMinutes),
  fees: sum(rows, (row) => row.fees),
  cost: sumKnown(rows, (row) => row.cost),
  unbilled: sum(rows, (row) => row.unbilled),
  advances: sum(rows, (row) => row.advances),
})

/** What the fees leave after the cost of the work. */
export const getResult = ({ fees, cost }: Pick<Sums, "fees" | "cost">) =>
  cost === null ? null : fees - cost

/** Fees for each hour worked, whether billable or not. */
export const getFeesPerHour = ({ fees, minutes }: Pick<Sums, "fees" | "minutes">) =>
  minutes ? Math.round((fees * 60) / minutes) : null

export type ClientFigures = Sums & { clientId: string; clientName: string; caseCount: number }
export function groupByClient(cases: CaseFigures[]): ClientFigures[] {
  const groups = new Map<string, CaseFigures[]>()
  for (const row of cases) groups.set(row.clientId, [...(groups.get(row.clientId) ?? []), row])
  return [...groups.values()].map((rows) => ({
    clientId: rows[0].clientId,
    clientName: rows[0].clientName,
    caseCount: rows.length,
    ...addUp(rows),
  }))
}

const toPercent = (part: number, whole: number | null) =>
  whole ? Math.round((part / whole) * 100) : null
/** Recorded time in percent of the working time. */
export const getUtilization = ({ minutes, targetMinutes }: Pick<Person, "minutes" | "targetMinutes">) =>
  toPercent(minutes, targetMinutes)
/** Billable time in percent of the recorded time. */
export const getBillableShare = ({
  billableMinutes,
  minutes,
}: Pick<Person, "billableMinutes" | "minutes">) => toPercent(billableMinutes, minutes)
