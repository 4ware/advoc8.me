"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { PlusIcon } from "lucide-react"
import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import { legalAreaLabels } from "@/features/cases/types/case"
import { useColleagueOptions } from "@/features/clients/hooks/use-colleague-options"
import { documentCategoryLabels } from "@/features/documents/types/document"
import { taskKindLabels } from "@/features/tasks/types/task"
import { useSaveWorkflow } from "@/features/workflows/hooks/use-workflows"
import { getWorkflowErrorMessage } from "@/features/workflows/lib/workflow-error"
import {
  emptyStep,
  hasArea,
  hasCategory,
  workflowInputSchema,
  workflowTaskKinds,
  workflowTriggerLabels,
  type WorkflowInput,
} from "@/features/workflows/types/workflow"
import { useAppForm } from "@/hooks/use-app-form"

const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))
const kindOptions = workflowTaskKinds.map((value) => ({ value, label: taskKindLabels[value] }))

/** Name, trigger and the tasks it creates. Days are typed, so they start as text. */
export function WorkflowForm({
  id,
  defaultValues,
  onSaved,
}: {
  /** Null for a new one. */
  id: string | null
  defaultValues: WorkflowInput
  onSaved: () => void
}) {
  const save = useSaveWorkflow(id)
  const [, ...colleagues] = useColleagueOptions("")
  const form = useAppForm({
    defaultValues: {
      ...defaultValues,
      steps: defaultValues.steps.map((step) => ({ ...step, days: String(step.days) as unknown })),
    },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: workflowInputSchema },
    onSubmit: async ({ value }) => {
      try {
        await save.mutateAsync(workflowInputSchema.parse(value))
        onSaved()
      } catch {
        // Shown through `save.error`.
      }
    },
  })
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.AppField name="name">
        {(field) => <field.TextField label="Name" autoComplete="off" />}
      </form.AppField>
      <form.AppField name="trigger">
        {(field) => (
          <field.SelectField label="Startet, wenn" options={toOptions(workflowTriggerLabels)} />
        )}
      </form.AppField>
      <form.Subscribe selector={(state) => state.values.trigger}>
        {(trigger) => (
          <>
            {hasArea(trigger) ? (
              <form.AppField name="area">
                {(field) => (
                  <field.SelectField
                    label="Nur in diesem Sachgebiet"
                    options={[{ value: "", label: "Alle" }, ...toOptions(legalAreaLabels)]}
                  />
                )}
              </form.AppField>
            ) : null}
            {hasCategory(trigger) ? (
              <form.AppField name="category">
                {(field) => (
                  <field.SelectField
                    label="Nur bei dieser Art"
                    options={[{ value: "", label: "Alle" }, ...toOptions(documentCategoryLabels)]}
                  />
                )}
              </form.AppField>
            ) : null}
          </>
        )}
      </form.Subscribe>
      <form.Field name="steps" mode="array">
        {(steps) => (
          <div className="flex flex-col gap-4">
            {steps.state.value.map((_, index) => (
              <fieldset
                // Steps have no id of their own and are only added at the end.
                key={index}
                className="grid gap-4 rounded-md bg-muted/40 p-4 sm:grid-cols-2"
              >
                <legend className="sr-only">Aufgabe {index + 1}</legend>
                <div className="sm:col-span-2">
                  <form.AppField name={`steps[${index}].title`}>
                    {(field) => (
                      <field.TextField label={`Aufgabe ${index + 1}`} autoComplete="off" />
                    )}
                  </form.AppField>
                </div>
                <form.AppField name={`steps[${index}].kind`}>
                  {(field) => <field.SelectField label="Art" options={kindOptions} />}
                </form.AppField>
                <form.AppField name={`steps[${index}].days`}>
                  {(field) => <field.TextField label="Fällig nach Tagen" type="number" />}
                </form.AppField>
                <div className="sm:col-span-2">
                  <form.AppField name={`steps[${index}].assigneeUserId`}>
                    {(field) => (
                      <field.SelectField
                        label="Zuständig"
                        options={[
                          { value: "", label: "Automatisch" },
                          ...colleagues,
                          ...(field.state.value &&
                          !colleagues.some(({ value }) => value === field.state.value)
                            ? [{ value: field.state.value, label: "Nicht mehr im Team" }]
                            : []),
                        ]}
                      />
                    )}
                  </form.AppField>
                </div>
                {steps.state.value.length > 1 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="justify-self-start"
                    aria-label={`Aufgabe ${index + 1} entfernen`}
                    onClick={() => steps.removeValue(index)}
                  >
                    Entfernen
                  </Button>
                ) : null}
              </fieldset>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => steps.pushValue({ ...emptyStep, days: "0" })}
            >
              <PlusIcon />
              Weitere Aufgabe
            </Button>
          </div>
        )}
      </form.Field>
      <form.AppField name="enabled">
        {(field) => (
          <field.CheckboxField
            label="Workflow ist aktiv"
            description="Er läuft einmal für jede Akte, jedes Dokument oder jeden Mandanten, ab jetzt und nicht rückwirkend."
          />
        )}
      </form.AppField>
      {save.error ? <FormMessage>{getWorkflowErrorMessage(save.error)}</FormMessage> : null}
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-4">Workflow speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
