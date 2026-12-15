"use client"

import { PlusIcon } from "lucide-react"
import Link from "next/link"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { TaskItems } from "@/features/tasks/components/task-items"
import { useTasks } from "@/features/tasks/hooks/use-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"
import type { TaskQuery } from "@/features/tasks/types/task"

/** Open and closed items of one client or case. */
export function TaskPanels({
  query,
  newHref,
}: {
  query: Pick<TaskQuery, "clientId" | "caseId">
  /** Left out where nothing may be added. */
  newHref?: string
}) {
  const open = useTasks({ ...query, status: "open" })
  const closed = useTasks({ ...query, status: "closed" })
  const error = open.error ?? closed.error
  return (
    <div className="flex flex-col gap-5">
      {error ? <FormMessage>{getTaskErrorMessage(error)}</FormMessage> : null}
      <Panel
        title="Fristen, Termine und Aufgaben"
        action={
          newHref ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                render={<Link href={`${newHref}&kind=follow-up`} />}
              >
                <PlusIcon />
                Wiedervorlage
              </Button>
              <Button variant="outline" size="sm" render={<Link href={newHref} />}>
                <PlusIcon />
                Eintrag anlegen
              </Button>
            </div>
          ) : null
        }
      >
        {open.data?.tasks.length ? (
          <TaskItems tasks={open.data.tasks} />
        ) : open.data ? (
          <PanelEmpty>Nichts offen.</PanelEmpty>
        ) : null}
      </Panel>
      {closed.data?.tasks.length ? (
        <Panel title="Abgeschlossen">
          <TaskItems tasks={closed.data.tasks} />
        </Panel>
      ) : null}
      {[open.data, closed.data].some((data) => data && data.total > data.tasks.length) ? (
        <p className="text-sm text-muted-foreground">
          Hier fehlen Einträge, weil es zu viele sind. Sie finden sie unter{" "}
          <Link className="underline" href="/tasks">
            Fristen und Aufgaben
          </Link>
          .
        </p>
      ) : null}
    </div>
  )
}
