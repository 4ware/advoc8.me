"use client"

import { PlusIcon } from "lucide-react"
import Link from "next/link"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import type { ClientDetail } from "@/features/clients/types/client"
import { TaskItems } from "@/features/tasks/components/task-items"
import { useTasks } from "@/features/tasks/hooks/use-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"

export function ClientTasks({ client }: { client: ClientDetail }) {
  const open = useTasks({ clientId: client.id, status: "open" })
  const closed = useTasks({ clientId: client.id, status: "closed" })
  const error = open.error ?? closed.error
  return (
    <div className="flex flex-col gap-5">
      {error ? <FormMessage>{getTaskErrorMessage(error)}</FormMessage> : null}
      <Panel
        title="Fristen, Termine und Aufgaben"
        action={
          <Button
            variant="outline"
            size="sm"
            render={<Link href={`/tasks/new?client=${client.id}`} />}
          >
            <PlusIcon />
            Eintrag anlegen
          </Button>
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
    </div>
  )
}
