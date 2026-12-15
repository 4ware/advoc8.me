import { TextLink } from "@/components/text-link"
import { CaseStatusBadge } from "@/features/cases/components/case-status-badge"
import { legalAreaLabels, type CaseItem } from "@/features/cases/types/case"
import { taskKindLabels } from "@/features/tasks/types/task"
import { formatDate } from "@/lib/format-date"

function NextTask({ item }: { item: CaseItem }) {
  if (item.status === "closed") return null
  if (!item.nextTask) {
    return <p className="mt-0.5 text-destructive">Keine Wiedervorlage eingetragen</p>
  }
  const { id, kind, title, dueOn } = item.nextTask
  return (
    <p className="mt-0.5 text-muted-foreground">
      {taskKindLabels[kind]} am {formatDate(dueOn)}:{" "}
      <TextLink href={`/tasks/${id}`}>{title}</TextLink>
    </p>
  )
}

export function CaseItems({
  cases,
  showClient = true,
}: {
  cases: CaseItem[]
  showClient?: boolean
}) {
  return (
    <ul aria-label="Akten">
      {cases.map((item) => (
        <li key={item.id} className="border-t px-5 py-3.5 text-sm first:border-t-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground tabular-nums">{item.reference}</span>
            <TextLink href={`/cases/${item.id}`}>{item.title}</TextLink>
            <CaseStatusBadge status={item.status} />
          </p>
          <p className="mt-0.5 break-words text-muted-foreground">
            {[
              showClient ? item.clientName : "",
              item.opponents.length ? `gegen ${item.opponents.join(", ")}` : "",
              legalAreaLabels[item.area],
              item.responsible ?? "Nicht zugewiesen",
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <NextTask item={item} />
        </li>
      ))}
    </ul>
  )
}
