"use client"

import * as React from "react"
import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { getToday } from "@/features/clients/lib/retention"
import { AssigneeFilter } from "@/features/tasks/components/assignee-filter"
import { TaskItems } from "@/features/tasks/components/task-items"
import { useTasks } from "@/features/tasks/hooks/use-tasks"
import { groupTasks } from "@/features/tasks/lib/group-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"
import { taskKindLabels, taskKinds } from "@/features/tasks/types/task"

export function TaskList({
  currentUserId,
  initialAssignee,
}: {
  currentUserId: string
  initialAssignee: string
}) {
  const [assignee, setAssignee] = React.useState(initialAssignee)
  const [kind, setKind] = React.useState("")
  const [status, setStatus] = React.useState<"open" | "closed">("open")
  const { data, error, isPending } = useTasks({
    status,
    assignee: assignee || undefined,
    kind: taskKinds.find((value) => value === kind),
  })
  const groups = !data
    ? []
    : status === "open"
      ? groupTasks(data.tasks, getToday())
      : data.tasks.length
        ? [{ title: "Abgeschlossen", tasks: data.tasks }]
        : []

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-3">
        <AssigneeFilter value={assignee} currentUserId={currentUserId} onChange={setAssignee} />
        <NativeSelect
          aria-label="Nach Art filtern"
          className="h-10 bg-card"
          value={kind}
          onChange={(event) => setKind(event.target.value)}
        >
          <NativeSelectOption value="">Alle Arten</NativeSelectOption>
          {taskKinds.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {taskKindLabels[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Nach Status filtern"
          className="h-10 bg-card"
          value={status}
          onChange={(event) => setStatus(event.target.value === "closed" ? "closed" : "open")}
        >
          <NativeSelectOption value="open">Offen</NativeSelectOption>
          <NativeSelectOption value="closed">Abgeschlossen</NativeSelectOption>
        </NativeSelect>
      </div>
      {error ? <FormMessage>{getTaskErrorMessage(error)}</FormMessage> : null}
      {isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Einträge werden geladen …
        </p>
      ) : null}
      {groups.map(({ title, tasks }) => (
        <Panel key={title} title={title}>
          <TaskItems tasks={tasks} />
        </Panel>
      ))}
      {data && !groups.length ? (
        <p className="rounded-[8px] border bg-card px-5 py-12 text-center text-sm text-muted-foreground">
          Keine Einträge.
        </p>
      ) : null}
      {data && data.total > data.tasks.length ? (
        <p className="text-sm text-muted-foreground">
          {data.tasks.length} von {data.total} Einträgen. Bitte grenzen Sie die Auswahl ein.
        </p>
      ) : null}
    </div>
  )
}
