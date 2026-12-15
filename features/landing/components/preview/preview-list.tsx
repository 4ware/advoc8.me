import type { LucideIcon } from "lucide-react"

/** Simple icon list for the clients and documents areas of the dashboard. */
export function PreviewList({
  icon: Icon,
  items,
  hint,
}: {
  icon: LucideIcon
  items: string[]
  hint: string
}) {
  return (
    <ul className="my-6">
      {items.map((item) => (
        <li key={item} className="flex items-center gap-3 border-b py-5 text-[11px]">
          <Icon aria-hidden="true" className="size-[18px] shrink-0" />
          <span className="font-bold">{item}</span>
          <span className="ml-auto text-muted-foreground">{hint}</span>
        </li>
      ))}
    </ul>
  )
}
