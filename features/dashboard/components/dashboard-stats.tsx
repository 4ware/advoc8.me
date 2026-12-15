"use client"

import { CheckIcon, Clock3Icon, FolderClosedIcon } from "lucide-react"
import { useCaseSummary } from "@/features/cases/hooks/use-cases"
import { useTaskSummary } from "@/features/tasks/hooks/use-tasks"

export function DashboardStats() {
  const { data, isError } = useTaskSummary()
  const cases = useCaseSummary()
  const overdue = data?.overdueTasks ?? 0
  const stats = [
    {
      label: "Laufende Akten",
      value: cases.data?.openCases,
      hint: "Ganze Kanzlei",
      icon: FolderClosedIcon,
      isError: cases.isError,
    },
    {
      label: "Meine offenen Aufgaben",
      value: data?.openTasks,
      hint: overdue ? `Davon ${overdue} überfällig` : "Nichts überfällig",
      icon: CheckIcon,
      isError,
    },
    {
      label: "Anstehende Fristen",
      value: data?.upcomingDeadlines,
      hint: "Ganze Kanzlei, nächste 7 Tage und überfällige",
      icon: Clock3Icon,
      isError,
    },
  ]
  return (
    <dl className="grid grid-cols-3 gap-4 max-[760px]:grid-cols-1">
      {stats.map(({ label, value, hint, icon: Icon, isError }) => (
        <div key={label} className="rounded-[8px] border bg-card p-5">
          <dt className="flex items-center justify-between text-sm text-muted-foreground">
            {label}
            <Icon aria-hidden="true" className="size-4 shrink-0" />
          </dt>
          {/* A dash until it is known: zero would be a false all-clear. */}
          <dd className="mt-2 text-[32px] leading-none font-semibold tracking-[-1px]">
            {value ?? "–"}
          </dd>
          <dd className="mt-2 text-xs text-muted-foreground">
            {value !== undefined ? hint : isError ? "Nicht verfügbar" : "Wird geladen"}
          </dd>
        </div>
      ))}
    </dl>
  )
}
