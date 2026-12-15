import type { LucideIcon } from "lucide-react"

/** Titled card; shows its empty state until the feature behind it exists. */
export function DashboardPanel({
  icon: Icon,
  title,
  empty,
}: {
  icon: LucideIcon
  title: string
  empty: string
}) {
  return (
    <section aria-label={title} className="rounded-[8px] border bg-card">
      <h2 className="border-b px-5 py-4 text-sm font-semibold">{title}</h2>
      <div className="flex flex-col items-center gap-3 px-5 py-12 text-sm text-muted-foreground">
        <span
          aria-hidden="true"
          className="grid size-11 place-items-center rounded-[10px] bg-wash text-secondary-foreground"
        >
          <Icon className="size-5 stroke-[1.5]" />
        </span>
        {empty}
      </div>
    </section>
  )
}
