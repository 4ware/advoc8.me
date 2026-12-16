"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { CaseSelect } from "@/features/cases/components/case-select"
import { useColleagueOptions } from "@/features/clients/hooks/use-colleague-options"
import { ClientPicker } from "@/features/clients/components/client-picker"
import {
  CalculationResult,
  DeadlineCalculator,
} from "@/features/tasks/components/deadline-calculator"
import { calculateDeadline, suggestReminder } from "@/features/tasks/lib/deadline-calculator"
import {
  deadlineTypeLabels,
  taskKindLabels,
  updateTaskSchema,
  type TaskInput,
  type UpdateTaskValues,
} from "@/features/tasks/types/task"
import { useAppForm } from "@/hooks/use-app-form"

const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))
const kindOptions = toOptions(taskKindLabels)
const deadlineTypeOptions = toOptions(deadlineTypeLabels)

/** For adding and editing; a saved item keeps its kind. */
export function TaskForm({
  defaultValues,
  clientName,
  isNew = false,
  period = null,
  submitLabel,
  message,
  onSubmit,
}: {
  defaultValues: TaskInput
  clientName: string
  isNew?: boolean
  /** Fills the calculator when the start of the period isn't known yet. */
  period?: React.ComponentProps<typeof DeadlineCalculator>["initial"]
  submitLabel: string
  /** Shown above the button: an error or success. */
  message?: React.ReactNode
  onSubmit: (values: UpdateTaskValues) => Promise<void>
}) {
  const assigneeOptions = useColleagueOptions(defaultValues.assigneeUserId)
  const schema = updateTaskSchema.superRefine(({ kind, dueOn, changeNote }, ctx) => {
    if (isNew || kind !== "deadline" || dueOn === defaultValues.dueOn || changeNote) return
    ctx.addIssue({
      code: "custom",
      path: ["changeNote"],
      message: "Bitte begründen Sie das neue Datum.",
    })
  })
  const form = useAppForm({
    defaultValues: { ...defaultValues, changeNote: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmit: ({ value }) => onSubmit(updateTaskSchema.parse(value)),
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
      <form.Subscribe selector={(state) => state.values.kind}>
        {(kind) => (
          <>
            <Panel title="Eintrag">
              <div className="grid gap-5 p-5 sm:grid-cols-2">
                {isNew ? (
                  <form.AppField name="kind">
                    {(field) => <field.SelectField label="Art" options={kindOptions} />}
                  </form.AppField>
                ) : null}
                <form.AppField name="title">
                  {(field) => <field.TextField label="Bezeichnung" autoComplete="off" />}
                </form.AppField>
                <form.AppField name="assigneeUserId">
                  {(field) => <field.SelectField label="Zuständig" options={assigneeOptions} />}
                </form.AppField>
                <form.AppField name="clientId">
                  {(field) => (
                    <ClientPicker
                      initialName={clientName}
                      value={field.state.value}
                      onChange={(clientId) => {
                        field.handleChange(clientId)
                        form.setFieldValue("caseId", "")
                      }}
                    />
                  )}
                </form.AppField>
                <form.Subscribe selector={(state) => state.values.clientId}>
                  {(clientId) => (
                    <form.AppField name="caseId">
                      {(field) => (
                        <CaseSelect
                          clientId={clientId}
                          value={field.state.value}
                          onChange={field.handleChange}
                        />
                      )}
                    </form.AppField>
                  )}
                </form.Subscribe>
              </div>
            </Panel>
            <Panel title={kind === "deadline" ? "Frist" : "Zeitpunkt"}>
              <div className="grid gap-5 p-5 sm:grid-cols-2">
                {kind === "deadline" ? (
                  <>
                    <form.AppField name="deadlineType">
                      {(field) => (
                        <field.SelectField label="Fristart" options={deadlineTypeOptions} />
                      )}
                    </form.AppField>
                    <form.AppField name="legalBasis">
                      {(field) => (
                        <field.TextField label="Grundlage" placeholder="z. B. § 517 ZPO" />
                      )}
                    </form.AppField>
                    <DeadlineCalculator
                      initial={defaultValues.calculation ?? period}
                      onCalculate={(calculation, preset) => {
                        const { dueOn } = calculateDeadline(calculation)
                        form.setFieldValue("calculation", calculation)
                        form.setFieldValue("dueOn", dueOn)
                        form.setFieldValue("reminderOn", suggestReminder(calculation, dueOn))
                        if (!preset) return
                        form.setFieldValue("legalBasis", preset.basis)
                        if (!form.state.values.title.trim()) {
                          form.setFieldValue("title", preset.title)
                        }
                      }}
                    />
                    <form.Subscribe selector={(state) => state.values}>
                      {({ calculation, dueOn }) =>
                        calculation ? (
                          <div className="flex flex-col gap-3 sm:col-span-2">
                            <CalculationResult calculation={calculation} />
                            {dueOn > calculateDeadline(calculation).dueOn ? (
                              <FormMessage>
                                Das eingetragene Datum liegt nach dem berechneten Fristende.
                              </FormMessage>
                            ) : null}
                          </div>
                        ) : null
                      }
                    </form.Subscribe>
                  </>
                ) : null}
                <form.AppField name="dueOn">
                  {(field) => (
                    <field.TextField
                      label={kind === "deadline" ? "Fristende" : "Datum"}
                      type="date"
                    />
                  )}
                </form.AppField>
                <form.AppField name="reminderOn">
                  {(field) => (
                    <field.TextField
                      label={kind === "deadline" ? "Vorfrist" : "Erinnerung am (optional)"}
                      type="date"
                    />
                  )}
                </form.AppField>
                <form.AppField name="dueTime">
                  {(field) => <field.TextField label="Uhrzeit (optional)" type="time" />}
                </form.AppField>
                {kind === "deadline" && !isNew ? (
                  <form.Subscribe selector={(state) => state.values.dueOn}>
                    {(dueOn) =>
                      dueOn !== defaultValues.dueOn ? (
                        <div className="sm:col-span-2">
                          <form.AppField name="changeNote">
                            {(field) => (
                              <field.TextareaField
                                label="Grund für das neue Fristende"
                                rows={2}
                              />
                            )}
                          </form.AppField>
                        </div>
                      ) : null
                    }
                  </form.Subscribe>
                ) : null}
                <div className="sm:col-span-2">
                  <form.AppField name="notes">
                    {(field) => <field.TextareaField label="Notizen" rows={3} />}
                  </form.AppField>
                </div>
                {kind === "deadline" ? (
                  <p className="text-sm text-muted-foreground sm:col-span-2">
                    Die Berechnung ist ein Vorschlag. Bitte prüfen Sie jede Frist selbst, auch
                    regionale Feiertage, die Bekanntgabe und besondere Vorschriften.
                  </p>
                ) : null}
              </div>
            </Panel>
          </>
        )}
      </form.Subscribe>
      {message}
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-5">{submitLabel}</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
