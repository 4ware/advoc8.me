import { getRange, periods, type Period } from "@/features/controlling/lib/period"
import { rangeSchema, type Range } from "@/features/controlling/types/controlling"

export const controllingTabs = [
  { id: "revenue", label: "Umsatz" },
  { id: "utilization", label: "Auslastung" },
  { id: "receivables", label: "Offene Rechnungen" },
  { id: "profitability", label: "Rentabilität" },
  { id: "time", label: "Zeitaufwand" },
  { id: "statistics", label: "Statistik" },
] as const
export type ControllingTab = (typeof controllingTabs)[number]["id"]
export type View = { tab: ControllingTab; period: Period; range: Range }

type Params = Record<string, string | string[] | undefined>

/** Reads the address; whatever doesn't fit falls back to this year's revenue. */
export function parseView({ tab, period, from, to }: Params, today: string): View {
  const custom = rangeSchema.safeParse({ from, to })
  const known = periods.find((id) => id === period) ?? "year"
  const isCustom = known === "custom"
  return {
    tab: controllingTabs.find(({ id }) => id === tab)?.id ?? "revenue",
    period: isCustom && !custom.success ? "year" : known,
    range: isCustom
      ? custom.success
        ? custom.data
        : getRange("year", today)
      : getRange(known, today),
  }
}

export function getViewHref({ tab, period, range }: View) {
  const params = new URLSearchParams({ tab, period })
  if (period === "custom") {
    params.set("from", range.from)
    params.set("to", range.to)
  }
  return `/controlling?${params}`
}
