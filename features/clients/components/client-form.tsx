"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { z } from "zod"
import { Panel } from "@/components/panel"
import { useColleagues } from "@/features/clients/hooks/use-clients"
import { clientTypeOptions, splitNames } from "@/features/clients/lib/options"
import {
  clientInputSchema,
  createClientSchema,
  type ClientInput,
  type CreateClientValues,
} from "@/features/clients/types/client"
import { useAppForm } from "@/hooks/use-app-form"

/** The form has one text area for all opponents. */
const formSchema = z
  .object({ opponents: z.string() })
  .loose()
  .superRefine((value, ctx) => {
    const result = createClientSchema.safeParse({
      ...value,
      opponents: splitNames(value.opponents),
    })
    for (const issue of result.error?.issues ?? []) {
      ctx.addIssue({ code: "custom", path: issue.path.slice(0, 1), message: issue.message })
    }
  }) as unknown as z.ZodType<FormValues, FormValues>

type FormValues = ClientInput & { opponents: string }

function FieldGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-5 p-5 sm:grid-cols-2">{children}</div>
}

/** Master data of a client, for adding and editing. */
export function ClientForm({
  defaultValues,
  withOpponents = false,
  submitLabel,
  message,
  onSubmit,
}: {
  defaultValues: ClientInput
  /** Asked when adding; later they have their own section. */
  withOpponents?: boolean
  submitLabel: string
  /** Shown above the button: errors, hits or success. */
  message?: React.ReactNode
  onSubmit: (values: CreateClientValues) => Promise<void>
}) {
  const colleagues = useColleagues()
  const responsible = defaultValues.responsibleUserId
  const responsibleOptions = [
    { value: "", label: "Nicht zugewiesen" },
    ...(colleagues.data ?? []).map(({ userId, name }) => ({ value: userId, label: name })),
  ]
  if (responsible && !responsibleOptions.some(({ value }) => value === responsible)) {
    responsibleOptions.push({
      value: responsible,
      label: colleagues.data ? "Ehemaliges Teammitglied" : "Wird geladen …",
    })
  }

  const form = useAppForm({
    defaultValues: { ...defaultValues, opponents: "" } as FormValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: formSchema },
    onSubmit: ({ value: { opponents, ...input } }) =>
      onSubmit({ ...clientInputSchema.parse(input), opponents: splitNames(opponents) }),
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
      <Panel title="Person oder Unternehmen">
        <FieldGrid>
          <form.AppField name="type">
            {(field) => <field.SelectField label="Art" options={clientTypeOptions} />}
          </form.AppField>
          <form.Subscribe selector={(state) => state.values.type}>
            {(type) =>
              type === "company" ? (
                <>
                  <form.AppField name="companyName">
                    {(field) => <field.TextField label="Firmenname" />}
                  </form.AppField>
                  <form.AppField name="registerNumber">
                    {(field) => <field.TextField label="Registernummer" />}
                  </form.AppField>
                </>
              ) : (
                <>
                  <form.AppField name="salutation">
                    {(field) => <field.TextField label="Anrede und Titel" />}
                  </form.AppField>
                  <form.AppField name="firstName">
                    {(field) => <field.TextField label="Vorname" />}
                  </form.AppField>
                  <form.AppField name="lastName">
                    {(field) => <field.TextField label="Nachname" />}
                  </form.AppField>
                  <form.AppField name="birthDate">
                    {(field) => <field.TextField label="Geburtsdatum" type="date" />}
                  </form.AppField>
                </>
              )
            }
          </form.Subscribe>
          <form.AppField name="taxId">
            {(field) => <field.TextField label="Steuernummer oder USt-IdNr." />}
          </form.AppField>
          <form.AppField name="responsibleUserId">
            {(field) => <field.SelectField label="Zuständig" options={responsibleOptions} />}
          </form.AppField>
        </FieldGrid>
      </Panel>
      <Panel title="Erreichbarkeit">
        <FieldGrid>
          <form.AppField name="email">
            {(field) => <field.TextField label="E-Mail-Adresse" type="email" />}
          </form.AppField>
          <form.AppField name="phone">
            {(field) => <field.TextField label="Telefon" type="tel" />}
          </form.AppField>
          <form.AppField name="street">
            {(field) => <field.TextField label="Straße und Hausnummer" />}
          </form.AppField>
          <form.AppField name="postalCode">
            {(field) => <field.TextField label="Postleitzahl" />}
          </form.AppField>
          <form.AppField name="city">
            {(field) => <field.TextField label="Ort" />}
          </form.AppField>
          <form.AppField name="country">
            {(field) => <field.TextField label="Land" />}
          </form.AppField>
        </FieldGrid>
      </Panel>
      {withOpponents ? (
        <Panel title="Gegenseite">
          <div className="p-5">
            <form.AppField name="opponents">
              {(field) => (
                <field.TextareaField
                  label="Namen für die Konfliktprüfung (einer pro Zeile)"
                  rows={3}
                />
              )}
            </form.AppField>
          </div>
        </Panel>
      ) : null}
      <Panel title="Datenschutz und Notizen">
        <FieldGrid>
          <form.AppField name="privacyNoticeOn">
            {(field) => (
              <field.TextField label="Datenschutzhinweise übergeben am" type="date" />
            )}
          </form.AppField>
          <form.AppField name="emailConsentOn">
            {(field) => (
              <field.TextField label="Einwilligung in E-Mail-Kontakt am" type="date" />
            )}
          </form.AppField>
          <div className="sm:col-span-2">
            <form.AppField name="notes">
              {(field) => <field.TextareaField label="Interne Notizen" rows={4} />}
            </form.AppField>
          </div>
        </FieldGrid>
      </Panel>
      {message}
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-5">{submitLabel}</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
