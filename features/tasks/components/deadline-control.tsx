"use client"

import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { getToday } from "@/features/clients/lib/retention"
import { TaskItems } from "@/features/tasks/components/task-items"
import { TaskLogList } from "@/features/tasks/components/task-log-list"
import { useDeadlineLog, useTasks } from "@/features/tasks/hooks/use-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"
import { addDays } from "@/lib/day"

/** The daily check: what is late, unverified, unassigned or due soon. */
export function DeadlineControl() {
  const deadlines = useTasks({ kind: "deadline", status: "open" })
  const log = useDeadlineLog()
  const today = getToday()
  const tasks = deadlines.data?.tasks ?? []
  const sections = [
    {
      title: "Überfällig",
      empty: "Keine Frist ist überfällig.",
      tasks: tasks.filter(({ dueOn }) => dueOn < today),
    },
    {
      title: "Heute und in den nächsten sieben Tagen",
      empty: "In den nächsten sieben Tagen läuft keine Frist ab.",
      tasks: tasks.filter(({ dueOn }) => dueOn >= today && dueOn <= addDays(today, 7)),
    },
    {
      title: "Noch nicht geprüft",
      empty: "Alle Fristen sind von einer zweiten Person geprüft.",
      tasks: tasks.filter(({ verifiedAt }) => !verifiedAt),
    },
    {
      title: "Ohne zuständige Person",
      empty: "Jede Frist hat eine zuständige Person.",
      tasks: tasks.filter(({ assignee }) => !assignee),
    },
  ]
  const error = deadlines.error ?? log.error

  return (
    <div className="flex flex-col gap-5">
      {error ? <FormMessage>{getTaskErrorMessage(error)}</FormMessage> : null}
      {deadlines.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Fristen werden geladen …
        </p>
      ) : null}
      {/* "Nothing is late" must never be shown because loading failed. */}
      {deadlines.data
        ? sections.map(({ title, empty, tasks: items }) => (
            <Panel key={title} title={`${title} (${items.length})`}>
              {items.length ? <TaskItems tasks={items} /> : <PanelEmpty>{empty}</PanelEmpty>}
            </Panel>
          ))
        : null}
      {deadlines.data && deadlines.data.total > tasks.length ? (
        <FormMessage>
          Es werden nur die {tasks.length} dringendsten von {deadlines.data.total} Fristen
          berücksichtigt.
        </FormMessage>
      ) : null}
      {log.data ? (
        <Panel title="Fristenprotokoll">
          {log.data.length ? (
            <TaskLogList entries={log.data} />
          ) : (
            <PanelEmpty>Noch keine Einträge.</PanelEmpty>
          )}
        </Panel>
      ) : null}
    </div>
  )
}
