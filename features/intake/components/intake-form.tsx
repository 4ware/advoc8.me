"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { legalAreaLabels, legalAreas } from "@/features/cases/types/case"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { clientTypeOptions } from "@/features/clients/lib/options"
import { intakeDataSchema, type IntakeData } from "@/features/intake/types/intake"
import { useAppForm } from "@/hooks/use-app-form"

const areaOptions = [
  { value: "other", label: "Weiß ich nicht oder etwas anderes" },
  ...legalAreas
    .filter((value) => value !== "other")
    .map((value) => ({ value, label: legalAreaLabels[value] })),
]

function FieldGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-5 p-5 sm:grid-cols-2">{children}</div>
}

/** Filled in by the client, so it explains what is needed and why. */
export function IntakeForm({
  defaultValues,
  error,
  onSubmit,
}: {
  defaultValues: IntakeData
  error: unknown
  onSubmit: (values: IntakeData) => Promise<void>
}) {
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: intakeDataSchema },
    onSubmit: ({ value }) => onSubmit(intakeDataSchema.parse(value)),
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
      <Panel title="Ihr Anliegen">
        <FieldGrid>
          <form.AppField name="subject">
            {(field) => <field.TextField label="Worum geht es?" />}
          </form.AppField>
          <form.AppField name="area">
            {(field) => <field.SelectField label="Rechtsgebiet" options={areaOptions} />}
          </form.AppField>
          <div className="sm:col-span-2">
            <form.AppField name="description">
              {(field) => (
                <field.TextareaField
                  label="Was ist passiert, und was möchten Sie erreichen?"
                  rows={7}
                />
              )}
            </form.AppField>
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <form.AppField name="opponents">
              {(field) => (
                <field.TextareaField label="Wer ist die Gegenseite? (ein Name pro Zeile)" rows={2} />
              )}
            </form.AppField>
            <p className="text-sm text-muted-foreground">
              Die Kanzlei prüft damit, ob sie die Gegenseite schon vertritt.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <form.AppField name="deadlines">
              {(field) => (
                <field.TextareaField label="Welche Fristen oder Termine kennen Sie?" rows={2} />
              )}
            </form.AppField>
            <p className="text-sm text-muted-foreground">
              Läuft in den nächsten Tagen eine Frist ab, rufen Sie die Kanzlei bitte zusätzlich an.
            </p>
          </div>
          <div className="sm:col-span-2">
            <form.AppField name="insurance">
              {(field) => (
                <field.TextField label="Rechtsschutzversicherung und Versicherungsnummer" />
              )}
            </form.AppField>
          </div>
        </FieldGrid>
      </Panel>
      <Panel title="Ihre Person oder Ihr Unternehmen">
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
                    {(field) => <field.TextField label="Vorname" autoComplete="given-name" />}
                  </form.AppField>
                  <form.AppField name="lastName">
                    {(field) => <field.TextField label="Nachname" autoComplete="family-name" />}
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
        </FieldGrid>
      </Panel>
      <Panel title="So erreicht Sie die Kanzlei">
        <FieldGrid>
          <form.AppField name="email">
            {(field) => <field.TextField label="E-Mail-Adresse" type="email" autoComplete="email" />}
          </form.AppField>
          <form.AppField name="phone">
            {(field) => <field.TextField label="Telefon" type="tel" autoComplete="tel" />}
          </form.AppField>
          <form.AppField name="street">
            {(field) => (
              <field.TextField label="Straße und Hausnummer" autoComplete="street-address" />
            )}
          </form.AppField>
          <form.AppField name="postalCode">
            {(field) => <field.TextField label="Postleitzahl" autoComplete="postal-code" />}
          </form.AppField>
          <form.AppField name="city">
            {(field) => <field.TextField label="Ort" autoComplete="address-level2" />}
          </form.AppField>
          <form.AppField name="country">
            {(field) => <field.TextField label="Land" autoComplete="country-name" />}
          </form.AppField>
          <div className="sm:col-span-2">
            <form.AppField name="emailConsent">
              {(field) => (
                <field.CheckboxField
                  label="Die Kanzlei darf mir auch per E-Mail schreiben"
                  description="Freiwillig. E-Mails sind weniger geschützt als dieses Portal. Sie können Ihre Einwilligung jederzeit widerrufen."
                />
              )}
            </form.AppField>
          </div>
        </FieldGrid>
      </Panel>
      {error ? <FormMessage>{getClientErrorMessage(error)}</FormMessage> : null}
      <form.Subscribe selector={(state) => state.submissionAttempts > 0 && !state.canSubmit}>
        {(isIncomplete) =>
          isIncomplete ? (
            <FormMessage>Bitte prüfen Sie die markierten Felder.</FormMessage>
          ) : null
        }
      </form.Subscribe>
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-5">
          Angaben an die Kanzlei senden
        </form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
