import { z } from "zod"
import { federalStates, getHoliday, isWorkday } from "@/features/tasks/lib/holidays"
import { addDays, addMonths, getWeekday } from "@/lib/day"

export const periodUnits = ["days", "weeks", "months"] as const
export type PeriodUnit = (typeof periodUnits)[number]
export const periodUnitLabels: Record<PeriodUnit, string> = {
  days: "Tage",
  weeks: "Wochen",
  months: "Monate",
}

const singularLabels: Record<PeriodUnit, string> = { days: "Tag", weeks: "Woche", months: "Monat" }

/** "1 Monat", "2 Wochen" */
export const formatPeriod = ({ amount, unit }: { amount: number; unit: PeriodUnit }) =>
  `${amount} ${(amount === 1 ? singularLabels : periodUnitLabels)[unit]}`

export const calculationSchema = z.object({
  /** Day of service, announcement or another event that starts the period. */
  eventOn: z.iso.date({ error: "Bitte geben Sie das Datum des Ereignisses ein." }),
  amount: z
    .number({ error: "Bitte geben Sie die Dauer ein." })
    .int({ error: "Bitte geben Sie eine ganze Zahl ein." })
    .min(1, { error: "Bitte geben Sie die Dauer ein." })
    .max(1000, { error: "Bitte geben Sie eine kürzere Dauer ein." }),
  unit: z.enum(periodUnits),
  /** Whose holidays count; empty for the nationwide ones only. */
  state: z.union([z.literal(""), z.enum(federalStates)]),
})
export type Calculation = z.infer<typeof calculationSchema>

/** Common periods. The event is the one the cited rule names. */
export const deadlinePresets = [
  { id: "zpo-517", title: "Berufung einlegen", basis: "§ 517 ZPO", amount: 1, unit: "months" },
  { id: "zpo-520", title: "Berufung begründen", basis: "§ 520 Abs. 2 ZPO", amount: 2, unit: "months" },
  { id: "zpo-548", title: "Revision einlegen", basis: "§ 548 ZPO", amount: 1, unit: "months" },
  { id: "zpo-551", title: "Revision begründen", basis: "§ 551 Abs. 2 ZPO", amount: 2, unit: "months" },
  { id: "zpo-569", title: "Sofortige Beschwerde einlegen", basis: "§ 569 Abs. 1 ZPO", amount: 2, unit: "weeks" },
  { id: "zpo-339", title: "Einspruch gegen Versäumnisurteil", basis: "§ 339 Abs. 1 ZPO", amount: 2, unit: "weeks" },
  { id: "zpo-276", title: "Verteidigungsanzeige", basis: "§ 276 Abs. 1 ZPO", amount: 2, unit: "weeks" },
  { id: "kschg-4", title: "Kündigungsschutzklage erheben", basis: "§ 4 KSchG", amount: 3, unit: "weeks" },
  { id: "vwgo-70", title: "Widerspruch einlegen", basis: "§ 70 Abs. 1 VwGO", amount: 1, unit: "months" },
  { id: "vwgo-74", title: "Klage vor dem Verwaltungsgericht erheben", basis: "§ 74 Abs. 1 VwGO", amount: 1, unit: "months" },
  { id: "ao-355", title: "Einspruch gegen Steuerbescheid", basis: "§ 355 Abs. 1 AO", amount: 1, unit: "months" },
  { id: "stpo-410", title: "Einspruch gegen Strafbefehl", basis: "§ 410 Abs. 1 StPO", amount: 2, unit: "weeks" },
  { id: "stpo-314", title: "Berufung einlegen (Strafsache)", basis: "§ 314 Abs. 1 StPO", amount: 1, unit: "weeks" },
  { id: "stpo-341", title: "Revision einlegen (Strafsache)", basis: "§ 341 Abs. 1 StPO", amount: 1, unit: "weeks" },
] as const satisfies Array<{
  id: string
  title: string
  basis: string
  amount: number
  unit: PeriodUnit
}>

/**
 * The last day of a period that starts with an event: the day of the event
 * doesn't count (§ 187 Abs. 1 BGB), weeks and months end on the same-named day
 * (§ 188 BGB), and an end on a weekend or holiday moves to the next workday
 * (§ 193 BGB, § 222 Abs. 2 ZPO, § 43 Abs. 2 StPO).
 */
export function calculateDeadline({ eventOn, amount, unit, state }: Calculation) {
  const periodEnd =
    unit === "months"
      ? addMonths(eventOn, amount)
      : addDays(eventOn, unit === "weeks" ? amount * 7 : amount)
  let dueOn = periodEnd
  while (!isWorkday(dueOn, state)) dueOn = addDays(dueOn, 1)
  return {
    dueOn,
    periodEnd,
    /** Why the end moved, e.g. "Samstag" or "Karfreitag". */
    movedBecause:
      dueOn === periodEnd
        ? null
        : (getHoliday(periodEnd, state) ?? (getWeekday(periodEnd) === 6 ? "Samstag" : "Sonntag")),
  }
}

/** A week ahead, three days for short periods; on a workday. */
export function suggestReminder({ unit, amount, state }: Calculation, dueOn: string) {
  const isShort = unit === "days" ? amount <= 21 : unit === "weeks" && amount <= 3
  let day = addDays(dueOn, isShort ? -3 : -7)
  while (!isWorkday(day, state)) day = addDays(day, -1)
  return day
}
