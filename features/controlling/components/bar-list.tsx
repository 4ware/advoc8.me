import { PanelEmpty } from "@/components/panel"

export type Bar = { key: string; label: React.ReactNode; value: number; text: string }

/** Amounts side by side, each with its number at the end. */
export function BarList({
  label,
  bars,
  empty,
  limit = 8,
}: {
  label: string
  bars: Bar[]
  empty: string
  limit?: number
}) {
  if (!bars.length) return <PanelEmpty>{empty}</PanelEmpty>
  const highest = Math.max(...bars.map(({ value }) => value), 1)
  const hidden = bars.length - limit
  return (
    <>
      <ul aria-label={label} className="flex flex-col gap-3.5 p-5 text-sm">
        {bars.slice(0, limit).map(({ key, label, value, text }) => (
          <li key={key}>
            <div className="flex items-baseline justify-between gap-4">
              <span className="min-w-0 break-words">{label}</span>
              <span className="shrink-0 font-medium tabular-nums">{text}</span>
            </div>
            {/* Nothing to draw below zero; the number says it. */}
            <span
              aria-hidden="true"
              className="mt-1.5 block h-2 min-w-0 rounded-r-[4px] bg-chart-1"
              style={{ width: `${(Math.max(value, 0) / highest) * 100}%` }}
            />
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <p className="border-t px-5 py-3 text-sm text-muted-foreground">
          {hidden} weitere {hidden === 1 ? "ist" : "sind"} nicht dargestellt.
        </p>
      ) : null}
    </>
  )
}
