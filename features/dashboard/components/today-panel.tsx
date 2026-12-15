"use client"

import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { TaskItems } from "@/features/tasks/components/task-items"
import { useTaskSummary } from "@/features/tasks/hooks/use-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"

/** The user's own items for today, and whatever is overdue. */
export function TodayPanel() {
  const { data, error } = useTaskSummary()
  return (
    <Panel
      title="Heute im Blick"
      action={
        <span className="text-sm">
          <TextLink href="/tasks">Alle anzeigen</TextLink>
        </span>
      }
    >
      {error ? (
        <div className="p-5">
          <FormMessage>{getTaskErrorMessage(error)}</FormMessage>
        </div>
      ) : !data ? (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      ) : data.today.length ? (
        <TaskItems tasks={data.today} />
      ) : (
        <PanelEmpty>Keine Termine oder Fristen für heute.</PanelEmpty>
      )}
    </Panel>
  )
}
