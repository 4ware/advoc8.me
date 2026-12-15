import { TextLink } from "@/components/text-link"
import { taskLogActionLabels, type TaskLogEntry } from "@/features/tasks/types/task"
import { formatDateTime } from "@/lib/format-date"

/** Log entries, with the item's title where several are mixed. */
export function TaskLogList({
  entries,
}: {
  entries: Array<TaskLogEntry & { taskId?: string; title?: string }>
}) {
  return (
    <ul className="max-h-[480px] overflow-y-auto">
      {entries.map(({ id, action, userName, detail, createdAt, taskId, title }) => (
        <li key={id} className="border-t px-5 py-3 text-sm first:border-t-0">
          <p className="flex flex-wrap justify-between gap-x-4">
            <span>
              <span className="font-medium">{taskLogActionLabels[action]}</span>
              {taskId ? (
                <>
                  : <TextLink href={`/tasks/${taskId}`}>{title}</TextLink>
                </>
              ) : null}
            </span>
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
  )
}
