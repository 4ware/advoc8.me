import { Panel } from "@/components/panel"
import { caseLogActionLabels, type CaseDetail } from "@/features/cases/types/case"
import { formatDateTime } from "@/lib/format-date"

export function CaseHistory({ item }: { item: CaseDetail }) {
  return (
    <Panel title="Verlauf">
      <ul aria-label="Verlauf">
        {item.log.map(({ id, action, userName, detail, createdAt }) => (
          <li key={id} className="border-t px-5 py-3 text-sm first:border-t-0">
            <p className="flex flex-wrap justify-between gap-x-4">
              <span className="font-medium">{caseLogActionLabels[action]}</span>
              <span className="text-muted-foreground">
                {userName} · {formatDateTime(createdAt)}
              </span>
            </p>
            {detail ? (
              <p className="mt-0.5 break-words whitespace-pre-line text-muted-foreground">
                {detail}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </Panel>
  )
}
