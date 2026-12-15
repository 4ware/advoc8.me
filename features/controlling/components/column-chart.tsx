import { cn } from "cn"
import { getTicks } from "@/features/controlling/lib/chart-scale"

export type Column = { key: string; label: string; shortLabel: string; value: number }

/** One value over time. The exact numbers are in the table next to it. */
export function ColumnChart({
  label,
  columns,
  format,
  formatTick,
}: {
  label: string
  columns: Column[]
  format: (value: number) => string
  formatTick: (value: number) => string
}) {
  const ticks = getTicks(columns.map(({ value }) => value))
  const low = ticks[0]
  const span = ticks[ticks.length - 1] - low || 1
  const toPercent = (value: number) => ((value - low) / span) * 100
  // Every label would overlap on phones and in long periods.
  const labelStep = columns.length > 12 ? 3 : 1
  return (
    <div role="group" aria-label={label} className="flex gap-3 px-5 pt-6 pb-4 text-xs text-muted-foreground">
      <div aria-hidden="true" className="relative h-44 w-16 shrink-0 tabular-nums">
        {ticks.map((tick) => (
          <span
            key={tick}
            className="absolute right-0 translate-y-1/2 whitespace-nowrap"
            style={{ bottom: `${toPercent(tick)}%` }}
          >
            {formatTick(tick)}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="relative h-44">
          {ticks.map((tick) => (
            <span
              key={tick}
              aria-hidden="true"
              className={cn(
                "absolute inset-x-0 border-t",
                tick === 0 && "border-muted-foreground/60"
              )}
              style={{ bottom: `${toPercent(tick)}%` }}
            />
          ))}
          <ul className="absolute inset-0 flex">
            {columns.map(({ key, label, value }, index) => (
              <li
                key={key}
                tabIndex={0}
                aria-label={`${label}: ${format(value)}`}
                className="group relative min-w-0 flex-1 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span
                  className={cn(
                    "absolute left-1/2 w-[calc(100%-2px)] max-w-6 -translate-x-1/2 bg-chart-1 transition-[filter] group-hover:brightness-110 group-focus-visible:brightness-110",
                    value < 0 ? "rounded-b-[4px]" : "rounded-t-[4px]"
                  )}
                  style={{
                    bottom: `${toPercent(Math.min(value, 0))}%`,
                    height: `${(Math.abs(value) / span) * 100}%`,
                  }}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute top-0 z-10 hidden rounded-[6px] border bg-popover px-3 py-2 whitespace-nowrap shadow-float group-hover:block group-focus-visible:block",
                    // Stays inside the panel at both ends.
                    index < columns.length / 3
                      ? "left-0"
                      : index >= (columns.length * 2) / 3
                        ? "right-0"
                        : "left-1/2 -translate-x-1/2"
                  )}
                >
                  <span className="block text-sm font-semibold text-popover-foreground">
                    {format(value)}
                  </span>
                  {label}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div aria-hidden="true" className="mt-2 flex">
          {columns.map(({ key, shortLabel }, index) => (
            <span
              key={key}
              className={cn(
                "min-w-0 flex-1 text-center whitespace-nowrap",
                index % labelStep && "invisible",
                // Half of them have to do on phones.
                columns.length > 6 && index % 2 && "max-sm:invisible"
              )}
            >
              {shortLabel}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
