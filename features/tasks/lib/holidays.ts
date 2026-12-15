import { addDays, getWeekday } from "@/lib/day"

export const federalStates = [
  "BW", "BY", "BE", "BB", "HB", "HH", "HE", "MV", "NI", "NW", "RP", "SL", "SN", "ST", "SH", "TH",
] as const
export type FederalState = (typeof federalStates)[number]
export const federalStateLabels: Record<FederalState, string> = {
  BW: "Baden-Württemberg",
  BY: "Bayern",
  BE: "Berlin",
  BB: "Brandenburg",
  HB: "Bremen",
  HH: "Hamburg",
  HE: "Hessen",
  MV: "Mecklenburg-Vorpommern",
  NI: "Niedersachsen",
  NW: "Nordrhein-Westfalen",
  RP: "Rheinland-Pfalz",
  SL: "Saarland",
  SN: "Sachsen",
  ST: "Sachsen-Anhalt",
  SH: "Schleswig-Holstein",
  TH: "Thüringen",
}

const in_ = (...states: FederalState[]) => states

/** Easter Sunday in the Gregorian calendar (Meeus/Jones/Butcher). */
export function getEaster(year: number) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114
  const month = String(Math.floor(f / 31)).padStart(2, "0")
  return `${year}-${month}-${String((f % 31) + 1).padStart(2, "0")}`
}

/**
 * Public holidays by day. Holidays that apply to parts of a state only, such as
 * Mariä Himmelfahrt in Bavaria, are left out on purpose: a missing holiday makes
 * a deadline end too early, a wrong one too late.
 */
export function getHolidays(year: number, state: FederalState | "") {
  const easter = getEaster(year)
  const repentance = addDays(`${year}-11-22`, -((getWeekday(`${year}-11-22`) + 4) % 7))
  const holidays: Array<[day: string, name: string, states?: FederalState[]]> = [
    [`${year}-01-01`, "Neujahr"],
    [`${year}-01-06`, "Heilige Drei Könige", in_("BW", "BY", "ST")],
    [`${year}-03-08`, "Internationaler Frauentag", in_("BE", "MV")],
    [addDays(easter, -2), "Karfreitag"],
    [addDays(easter, 1), "Ostermontag"],
    [`${year}-05-01`, "Tag der Arbeit"],
    [addDays(easter, 39), "Christi Himmelfahrt"],
    [addDays(easter, 50), "Pfingstmontag"],
    [addDays(easter, 60), "Fronleichnam", in_("BW", "BY", "HE", "NW", "RP", "SL")],
    [`${year}-08-15`, "Mariä Himmelfahrt", in_("SL")],
    [`${year}-09-20`, "Weltkindertag", in_("TH")],
    [`${year}-10-03`, "Tag der Deutschen Einheit"],
    [`${year}-10-31`, "Reformationstag", in_("BB", "HB", "HH", "MV", "NI", "SN", "ST", "SH", "TH")],
    [`${year}-11-01`, "Allerheiligen", in_("BW", "BY", "NW", "RP", "SL")],
    [repentance, "Buß- und Bettag", in_("SN")],
    [`${year}-12-25`, "1. Weihnachtstag"],
    [`${year}-12-26`, "2. Weihnachtstag"],
  ]
  return new Map(
    holidays
      .filter(([, , states]) => !states || (state !== "" && states.includes(state)))
      .map(([day, name]) => [day, name])
  )
}

export const getHoliday = (day: string, state: FederalState | "") =>
  getHolidays(Number(day.slice(0, 4)), state).get(day)

export const isWorkday = (day: string, state: FederalState | "") =>
  getWeekday(day) < 6 && !getHoliday(day, state)
