"use client"

import { CheckIcon } from "lucide-react"
import { TextLink } from "@/components/text-link"
import { Button } from "@/components/ui/button"
import { TaskBadges } from "@/features/tasks/components/task-badges"
import { useCloseTask } from "@/features/tasks/hooks/use-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"
import type { Task } from "@/features/tasks/types/task"
import { formatDate } from "@/lib/format-date"

function TaskRow({ task }: { task: Task }) {
  const close = useCloseTask(task.id)
  return (
    <li className="flex items-center gap-4 border-t px-5 py-3.5 text-sm first:border-t-0">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <TextLink href={`/tasks/${task.id}`}>{task.title}</TextLink>
          <TaskBadges task={task} />
        </p>
        <p className="mt-0.5 text-muted-foreground">
          {formatDate(task.dueOn)}
          {task.dueTime ? `, ${task.dueTime} Uhr` : ""}
          {task.clientName ? ` · ${task.clientName}` : ""}
          {task.caseReference ? ` · Akte ${task.caseReference}` : ""} ·{" "}
          {task.assignee ?? "Nicht zugewiesen"}
        </p>
        {close.error ? (
          <p role="alert" className="mt-1 text-destructive">
            {getTaskErrorMessage(close.error)}
          </p>
        ) : null}
      </div>
      {/* Deadlines are completed on their own page, with a note. */}
      {task.status === "open" && task.kind !== "deadline" ? (
        <Button
          variant="outline"
          size="sm"
          aria-label={`${task.title} erledigen`}
          disabled={close.isPending}
          onClick={() => close.mutate({ status: "done", note: "" })}
        >
          <CheckIcon />
          Erledigt
        </Button>
      ) : null}
    </li>
  )
}

export function TaskItems({ tasks }: { tasks: Task[] }) {
  return (
    <ul>
      {tasks.map((task) => (
        <TaskRow key={task.id} task={task} />
      ))}
    </ul>
  )
}
