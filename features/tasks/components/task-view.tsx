"use client"

import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { Panel } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Button } from "@/components/ui/button"
import { CloseTaskForm } from "@/features/tasks/components/close-task-form"
import { CalculationResult } from "@/features/tasks/components/deadline-calculator"
import { TaskBadges } from "@/features/tasks/components/task-badges"
import { TaskForm } from "@/features/tasks/components/task-form"
import { TaskLogList } from "@/features/tasks/components/task-log-list"
import {
  useReopenTask,
  useTask,
  useUpdateTask,
  useVerifyTask,
} from "@/features/tasks/hooks/use-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"
import {
  deadlineTypeLabels,
  taskStatusLabels,
  type Task,
} from "@/features/tasks/types/task"
import { VersionList } from "@/features/versions/components/version-list"
import { formatDate, formatDateTime } from "@/lib/format-date"

/** The second pair of eyes on a deadline. */
function Verification({ task, canVerify }: { task: Task; canVerify: boolean }) {
  const verify = useVerifyTask(task.id)
  return (
    <Panel title="Vier-Augen-Prüfung">
      <div className="flex flex-col items-start gap-4 p-5 text-sm">
        <p>
          {deadlineTypeLabels[task.deadlineType]}
          {task.legalBasis ? `, ${task.legalBasis}` : ""}. Fristende am{" "}
          <strong>{formatDate(task.dueOn)}</strong>
          {task.reminderOn ? `, Vorfrist am ${formatDate(task.reminderOn)}` : ""}.
        </p>
        {task.calculation ? <CalculationResult calculation={task.calculation} /> : null}
        {verify.error ? <FormMessage>{getTaskErrorMessage(verify.error)}</FormMessage> : null}
        {task.verifiedAt ? (
          <p className="text-muted-foreground">
            Geprüft am {formatDateTime(task.verifiedAt)} von {task.verifiedBy}.
          </p>
        ) : canVerify ? (
          <Button disabled={verify.isPending} onClick={() => verify.mutate(task.dueOn)}>
            Fristende {formatDate(task.dueOn)} bestätigen
          </Button>
        ) : task.status === "open" ? (
          <p className="text-muted-foreground">
            Noch nicht geprüft. Das muss jemand anderes tun als die Person, die das Datum
            eingetragen hat.
          </p>
        ) : null}
      </div>
    </Panel>
  )
}

function ClosedTask({ task }: { task: Task }) {
  const reopen = useReopenTask(task.id)
  return (
    <Panel title={taskStatusLabels[task.status]}>
      <div className="flex flex-col items-start gap-4 p-5 text-sm">
        <p className="text-muted-foreground">
          {task.closedAt ? formatDateTime(task.closedAt) : ""} von {task.closedBy}
        </p>
        {task.closingNote ? (
          <p className="break-words whitespace-pre-line">{task.closingNote}</p>
        ) : null}
        {task.notes ? (
          <p className="break-words whitespace-pre-line">Notizen: {task.notes}</p>
        ) : null}
        {reopen.error ? <FormMessage>{getTaskErrorMessage(reopen.error)}</FormMessage> : null}
        <Button
          variant="outline"
          disabled={reopen.isPending}
          onClick={() => reopen.mutate(undefined)}
        >
          Wieder öffnen
        </Button>
      </div>
    </Panel>
  )
}

function EditTask({ task }: { task: Task }) {
  const update = useUpdateTask(task.id)
  return (
    <TaskForm
      defaultValues={task}
      clientName={task.clientName ?? ""}
      submitLabel="Änderungen speichern"
      message={
        update.error ? (
          <FormMessage>{getTaskErrorMessage(update.error)}</FormMessage>
        ) : update.isSuccess ? (
          <FormMessage tone="success">Die Änderungen sind gespeichert.</FormMessage>
        ) : null
      }
      onSubmit={(values) =>
        update.mutateAsync(values).then(
          () => {},
          () => {} // Shown through `update.error`.
        )
      }
    />
  )
}

/** One item: verification, completion, editing and its log. */
export function TaskView({ taskId }: { taskId: string }) {
  const { data, error, isPending } = useTask(taskId)
  if (!data) {
    return (
      <div className="flex flex-col items-start gap-4">
        {isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Eintrag wird geladen …
          </p>
        ) : (
          <FormMessage>{getTaskErrorMessage(error)}</FormMessage>
        )}
        <TextLink href="/tasks">Zurück zu Fristen und Aufgaben</TextLink>
      </div>
    )
  }

  const { task, log, canVerify } = data
  return (
    <>
      <PageHeading
        title={task.title}
        description={
          <div className="flex flex-wrap items-center gap-2">
            {formatDate(task.dueOn)}
            {task.dueTime ? `, ${task.dueTime} Uhr` : ""}
            <TaskBadges task={task} />
            <span>{task.assignee ?? "Nicht zugewiesen"}</span>
            {task.clientId ? (
              <TextLink href={`/clients/${task.clientId}?tab=tasks`}>{task.clientName}</TextLink>
            ) : null}
            {task.caseId ? (
              <TextLink href={`/cases/${task.caseId}?tab=tasks`}>Akte {task.caseReference}</TextLink>
            ) : null}
          </div>
        }
      />
      <div className="mt-7 flex flex-col gap-5">
        {task.kind === "deadline" ? <Verification task={task} canVerify={canVerify} /> : null}
        {task.status === "open" ? (
          <>
            <Panel title="Abschließen">
              <CloseTaskForm task={task} />
            </Panel>
            {/* Starts over with the new date as soon as it has moved. */}
            <EditTask key={task.dueOn} task={task} />
          </>
        ) : (
          <ClosedTask task={task} />
        )}
        <Panel title="Protokoll">
          <TaskLogList entries={log} />
        </Panel>
        <VersionList entity="task" entityId={task.id} />
      </div>
    </>
  )
}
