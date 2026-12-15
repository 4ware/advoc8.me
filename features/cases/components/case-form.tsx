"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { z } from "zod"
import { Panel } from "@/components/panel"
import {
  createCaseSchema,
  legalAreaLabels,
  legalAreas,
  type CaseInput,
  type CreateCaseValues,
} from "@/features/cases/types/case"
import { ClientPicker } from "@/features/clients/components/client-picker"
import { useColleagueOptions } from "@/features/clients/hooks/use-colleague-options"
import { getToday } from "@/features/clients/lib/retention"
import { splitNames } from "@/features/clients/lib/options"
import { useAppForm } from "@/hooks/use-app-form"

const areaOptions = legalAreas.map((value) => ({ value, label: legalAreaLabels[value] }))

type FormValues = CaseInput & { clientId: string; opponents: string }

/** The form has one text area for all opponents. */
const formSchema = z
  .object({ opponents: z.string() })
  .loose()
  .superRefine((value, ctx) => {
    const result = createCaseSchema.safeParse({ ...value, opponents: splitNames(value.opponents) })
    for (const issue of result.error?.issues ?? []) {
      ctx.addIssue({ code: "custom", path: issue.path.slice(0, 1), message: issue.message })
    }
  }) as unknown as z.ZodType<FormValues, FormValues>

/** For adding and editing; a saved case keeps its client. */
export function CaseForm({
  defaultValues,
  clientId,
  clientName,
  isNew = false,
  submitLabel,
  message,
  onSubmit,
}: {
  defaultValues: CaseInput
  clientId: string
  clientName: string
  isNew?: boolean
  submitLabel: string
  /** Shown above the button: an error or success. */
  message?: React.ReactNode
  onSubmit: (values: CreateCaseValues) => Promise<void>
}) {
  const responsibleOptions = useColleagueOptions(defaultValues.responsibleUserId)
  const form = useAppForm({
    defaultValues: { ...defaultValues, clientId, opponents: "" } as FormValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: formSchema },
    onSubmit: ({ value }) =>
      onSubmit(createCaseSchema.parse({ ...value, opponents: splitNames(value.opponents) })),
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
      <Panel title="Angaben zur Akte">
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          {isNew ? (
            <form.AppField name="clientId">
              {(field) => (
                <ClientPicker
                  label="Mandant"
                  initialName={clientName}
                  value={field.state.value}
                  error={field.state.meta.errors[0]?.message}
                  onChange={field.handleChange}
                />
              )}
            </form.AppField>
          ) : null}
          <form.AppField name="title">
            {(field) => (
              <field.TextField
                label="Bezeichnung"
                placeholder="z. B. Schmidt ./. Nordbau GmbH"
                autoComplete="off"
              />
            )}
          </form.AppField>
          <form.AppField name="area">
            {(field) => <field.SelectField label="Sachgebiet" options={areaOptions} />}
          </form.AppField>
          <form.AppField name="responsibleUserId">
            {(field) => <field.SelectField label="Zuständig" options={responsibleOptions} />}
          </form.AppField>
          <form.AppField name="openedOn">
            {(field) => <field.TextField label="Angelegt am" type="date" max={getToday()} />}
          </form.AppField>
          {isNew ? (
            <div className="sm:col-span-2">
              <form.AppField name="opponents">
                {(field) => (
                  <field.TextareaField label="Gegenseite, für die Konfliktprüfung (ein Name pro Zeile)" />
                )}
              </form.AppField>
            </div>
          ) : null}
          <div className="sm:col-span-2">
            <form.AppField name="description">
              {(field) => <field.TextareaField label="Sachverhalt" className="min-h-32" />}
            </form.AppField>
          </div>
        </div>
      </Panel>
      {message}
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-5">{submitLabel}</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
