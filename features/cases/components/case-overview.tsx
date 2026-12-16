"use client"

import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { CaseForm } from "@/features/cases/components/case-form"
import { CasePortal } from "@/features/cases/components/case-portal"
import { useUpdateCase } from "@/features/cases/hooks/use-cases"
import { getCaseErrorMessage } from "@/features/cases/lib/case-error"
import { caseInputSchema, type CaseDetail } from "@/features/cases/types/case"
import { TaskItems } from "@/features/tasks/components/task-items"
import { useTasks } from "@/features/tasks/hooks/use-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"

const SHOWN_TASKS = 3

/** What comes next; a running case without anything planned gets forgotten. */
function NextTasks({ item }: { item: CaseDetail }) {
  const { data, error } = useTasks({ caseId: item.id, status: "open" })
  const tab = `/cases/${item.id}?tab=tasks`
  return (
    <Panel
      title="Als Nächstes"
      action={
        data && data.total > SHOWN_TASKS ? (
          <span className="text-sm">
            <TextLink href={tab}>Alle {data.total} anzeigen</TextLink>
          </span>
        ) : null
      }
    >
      {error ? (
        <div className="p-5">
          <FormMessage>{getTaskErrorMessage(error)}</FormMessage>
        </div>
      ) : !data ? (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      ) : data.tasks.length ? (
        <TaskItems tasks={data.tasks.slice(0, SHOWN_TASKS)} />
      ) : (
        <p className="px-5 py-6 text-sm">
          Für diese Akte ist nichts eingetragen, sie könnte in Vergessenheit geraten.{" "}
          <TextLink href={`/tasks/new?case=${item.id}&kind=follow-up`}>
            Wiedervorlage anlegen
          </TextLink>
        </p>
      )}
    </Panel>
  )
}

export function CaseOverview({ item }: { item: CaseDetail }) {
  const update = useUpdateCase(item.id)
  return (
    <div className="flex flex-col gap-5">
      {item.status === "closed" ? null : <NextTasks item={item} />}
      <CasePortal item={item} />
      <CaseForm
        defaultValues={item.data}
        clientId={item.clientId}
        clientName={item.clientName}
        submitLabel="Änderungen speichern"
        message={
          update.error ? (
            <FormMessage>{getCaseErrorMessage(update.error)}</FormMessage>
          ) : update.isSuccess ? (
            <FormMessage tone="success">Die Änderungen sind gespeichert.</FormMessage>
          ) : null
        }
        onSubmit={(values) =>
          update.mutateAsync(caseInputSchema.parse(values)).then(
            () => {},
            () => {} // Shown through `update.error`.
          )
        }
      />
    </div>
  )
}
