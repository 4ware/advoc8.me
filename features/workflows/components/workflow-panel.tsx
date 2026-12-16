"use client"

import * as React from "react"
import { PlusIcon } from "lucide-react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { legalAreaLabels } from "@/features/cases/types/case"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { documentCategoryLabels } from "@/features/documents/types/document"
import { WorkflowForm } from "@/features/workflows/components/workflow-form"
import { useDeleteWorkflow, useWorkflows } from "@/features/workflows/hooks/use-workflows"
import { getWorkflowErrorMessage } from "@/features/workflows/lib/workflow-error"
import {
  emptyWorkflow,
  workflowExamples,
  workflowInputSchema,
  workflowTriggerLabels,
  type Workflow,
  type WorkflowInput,
} from "@/features/workflows/types/workflow"
import { formatDate } from "@/lib/format-date"

function describeTrigger({ trigger, area, category }: WorkflowInput) {
  const condition = area ? legalAreaLabels[area] : category ? documentCategoryLabels[category] : ""
  return condition
    ? `${workflowTriggerLabels[trigger]} (${condition})`
    : workflowTriggerLabels[trigger]
}

const describeDays = (days: number) =>
  days === 0 ? "am selben Tag" : days === 1 ? "nach 1 Tag" : `nach ${days} Tagen`

function WorkflowItem({
  workflow,
  canManage,
  onEdit,
  onDelete,
}: {
  workflow: Workflow
  canManage: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const { name, enabled, steps, runs, lastRunAt } = workflow
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 border-t px-5 py-3.5 text-sm first:border-t-0">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-medium break-words">
          {name}
          <Badge variant={enabled ? "secondary" : "outline"}>{enabled ? "Aktiv" : "Aus"}</Badge>
        </p>
        <p className="mt-0.5 text-muted-foreground">Startet, wenn: {describeTrigger(workflow)}</p>
        <ul className="mt-1.5 list-disc pl-5">
          {steps.map(({ title, days }, index) => (
            <li key={index} className="break-words">
              {title}, {describeDays(days)}
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {lastRunAt
            ? `${runs === 1 ? "Einmal" : `${runs}-mal`} gelaufen, zuletzt am ${formatDate(lastRunAt)}`
            : "Noch nicht gelaufen"}
        </p>
      </div>
      {canManage ? (
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-label={`Workflow „${name}“ bearbeiten`}
            onClick={onEdit}
          >
            Bearbeiten
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={`Workflow „${name}“ löschen`}
            onClick={onDelete}
          >
            Löschen
          </Button>
        </div>
      ) : null}
    </li>
  )
}

/** Tasks that create themselves when something happens in the Kanzlei. */
export function WorkflowPanel() {
  const { data, error } = useWorkflows()
  const remove = useDeleteWorkflow()
  const [edited, setEdited] = React.useState<{ id: string | null; values: WorkflowInput } | null>(
    null
  )
  const [deleted, setDeleted] = React.useState<Workflow | null>(null)
  const canManage = data?.canManage ?? false
  return (
    <Panel
      title="Workflows"
      action={
        canManage ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEdited({ id: null, values: emptyWorkflow })}
          >
            <PlusIcon />
            Workflow anlegen
          </Button>
        ) : null
      }
    >
      {error ? (
        <div className="p-5">
          <FormMessage>{getWorkflowErrorMessage(error)}</FormMessage>
        </div>
      ) : !data ? (
        <p role="status" className="p-5 text-sm text-muted-foreground">
          Workflows werden geladen …
        </p>
      ) : data.workflows.length ? (
        <ul>
          {data.workflows.map((workflow) => (
            <WorkflowItem
              key={workflow.id}
              workflow={workflow}
              canManage={canManage}
              onEdit={() =>
                setEdited({ id: workflow.id, values: workflowInputSchema.parse(workflow) })
              }
              onDelete={() => setDeleted(workflow)}
            />
          ))}
        </ul>
      ) : (
        <PanelEmpty>
          Ein Workflow legt Aufgaben von selbst an, zum Beispiel für jede neue Akte. Fristen legt
          er nie an.
        </PanelEmpty>
      )}
      {canManage && !data?.workflows.length ? (
        <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3.5 text-sm">
          Mit einem Beispiel beginnen:
          {workflowExamples.map((example) => (
            <Button
              key={example.name}
              variant="outline"
              size="sm"
              onClick={() => setEdited({ id: null, values: example })}
            >
              {example.name}
            </Button>
          ))}
        </div>
      ) : null}
      <FormDialog
        title={edited?.id ? "Workflow bearbeiten" : "Workflow anlegen"}
        description="Die Aufgaben erscheinen unter „Fristen und Aufgaben“. Fällt ein Tag auf ein Wochenende oder einen bundesweiten Feiertag, gilt der nächste Werktag. „Automatisch“ zuständig ist, wer die Akte oder den Mandanten betreut, sonst wer den Workflow auslöst."
        open={edited !== null}
        onOpenChange={(open) => (open ? null : setEdited(null))}
      >
        {edited ? (
          <WorkflowForm
            id={edited.id}
            defaultValues={edited.values}
            onSaved={() => setEdited(null)}
          />
        ) : null}
      </FormDialog>
      <ConfirmDialog
        title="Workflow löschen?"
        description="Aufgaben, die er schon angelegt hat, bleiben bestehen."
        confirmLabel="Löschen"
        error={remove.error ? getWorkflowErrorMessage(remove.error) : undefined}
        isPending={remove.isPending}
        open={deleted !== null}
        onOpenChange={(open) => (open ? null : setDeleted(null))}
        onConfirm={() =>
          deleted && remove.mutate(deleted.id, { onSuccess: () => setDeleted(null) })
        }
      />
    </Panel>
  )
}
