import { CheckIcon, Clock3Icon, FolderClosedIcon } from "lucide-react"

// No feature provides these numbers yet, so a new Kanzlei starts at zero.
const stats = [
  { label: "Aktive Akten", value: 0, hint: "Alles an einem Ort", icon: FolderClosedIcon },
  { label: "Offene Aufgaben", value: 0, hint: "Nichts für heute", icon: CheckIcon },
  { label: "Anstehende Fristen", value: 0, hint: "In den nächsten 7 Tagen", icon: Clock3Icon },
]

export function DashboardStats() {
  return (
    <dl className="grid grid-cols-3 gap-4 max-[760px]:grid-cols-1">
      {stats.map(({ label, value, hint, icon: Icon }) => (
        <div key={label} className="rounded-[8px] border bg-card p-5">
          <dt className="flex items-center justify-between text-sm text-muted-foreground">
            {label}
            <Icon aria-hidden="true" className="size-4 shrink-0" />
          </dt>
          <dd className="mt-2 text-[32px] leading-none font-semibold tracking-[-1px]">{value}</dd>
          <dd className="mt-2 text-xs text-muted-foreground">{hint}</dd>
        </div>
      ))}
    </dl>
  )
}
