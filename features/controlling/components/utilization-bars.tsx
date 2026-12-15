import { percentOrDash } from "@/features/controlling/lib/describe"
import { getUtilization } from "@/features/controlling/lib/figures"
import type { Person } from "@/features/controlling/types/controlling"

const legend = [
  { label: "Abrechenbar", className: "bg-chart-1" },
  { label: "Nicht abrechenbar", className: "bg-muted-foreground/50" },
]

/** Each person's time in percent of their own working time, so part-time is comparable. */
export function UtilizationBars({ people }: { people: Array<Person & { targetMinutes: number }> }) {
  const highest = Math.max(
    100,
    ...people.map(({ minutes, targetMinutes }) => (minutes / targetMinutes) * 100)
  )
  const toWidth = (part: number, target: number) => `${((part / target) * 100 * 100) / highest}%`
  return (
    <div className="p-5 text-sm">
      <ul aria-label="Legende" className="flex flex-wrap gap-x-5 gap-y-1 text-muted-foreground">
        {legend.map(({ label, className }) => (
          <li key={label} className="flex items-center gap-2">
            <span aria-hidden="true" className={`size-2.5 rounded-[2px] ${className}`} />
            {label}
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-3 border-l-[1.5px] border-dashed border-foreground" />
          Sollzeit (100 %)
        </li>
      </ul>
      <ul aria-label="Auslastung je Person" className="mt-5 flex flex-col gap-4">
        {people.map((person) => {
          const other = person.minutes - person.billableMinutes
          return (
            <li key={person.userId}>
              <div className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 break-words">{person.name}</span>
                <span className="shrink-0 font-medium tabular-nums">
                  {percentOrDash(getUtilization(person))}
                </span>
              </div>
              <div aria-hidden="true" className="relative mt-1.5 flex h-3 gap-0.5">
                {person.billableMinutes ? (
                  <span
                    className="bg-chart-1 last-of-type:rounded-r-[4px]"
                    style={{ width: toWidth(person.billableMinutes, person.targetMinutes) }}
                  />
                ) : null}
                {other ? (
                  <span
                    className="rounded-r-[4px] bg-muted-foreground/50"
                    style={{ width: toWidth(other, person.targetMinutes) }}
                  />
                ) : null}
                <i
                  className="absolute -inset-y-1 border-l-[1.5px] border-dashed border-foreground"
                  style={{ left: `calc(${10000 / highest}% - 1.5px)` }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
