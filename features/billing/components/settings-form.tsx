"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { useBillingSettings, useSaveSettings } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import { vatModeLabels, vatModes, type BillingSettings } from "@/features/billing/types/billing"
import { settingsFormSchema, toSettingsForm } from "@/features/billing/types/forms"
import { useAppForm } from "@/hooks/use-app-form"

function SettingsForm({ settings }: { settings: BillingSettings | null }) {
  const save = useSaveSettings()
  const form = useAppForm({
    defaultValues: toSettingsForm(settings),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: settingsFormSchema },
    onSubmit: async ({ value }) => {
      await save.mutateAsync(settingsFormSchema.parse(value)).catch(() => {}) // Shown below.
    },
  })
  return (
    <form
      noValidate
      className="flex flex-col gap-5 p-5"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.AppField name="street">
        {(field) => <field.TextField label="Straße und Hausnummer" autoComplete="street-address" />}
      </form.AppField>
      <div className="grid gap-5 sm:grid-cols-[1fr_2fr]">
        <form.AppField name="postalCode">
          {(field) => <field.TextField label="Postleitzahl" autoComplete="postal-code" />}
        </form.AppField>
        <form.AppField name="city">
          {(field) => <field.TextField label="Ort" autoComplete="address-level2" />}
        </form.AppField>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <form.AppField name="taxNumber">
          {(field) => <field.TextField label="Steuernummer oder USt-IdNr." />}
        </form.AppField>
        <form.AppField name="vatMode">
          {(field) => (
            <field.SelectField
              label="Umsatzsteuer"
              options={vatModes.map((value) => ({ value, label: vatModeLabels[value] }))}
            />
          )}
        </form.AppField>
      </div>
      <form.AppField name="iban">{(field) => <field.TextField label="IBAN" />}</form.AppField>
      <div className="grid gap-5 sm:grid-cols-2">
        <form.AppField name="bankName">
          {(field) => <field.TextField label="Bank (optional)" />}
        </form.AppField>
        <form.AppField name="accountHolder">
          {(field) => (
            <field.TextField label="Kontoinhaber (optional)" placeholder="Name der Kanzlei" />
          )}
        </form.AppField>
        <form.AppField name="paymentDays">
          {(field) => <field.TextField label="Zahlungsziel in Tagen" />}
        </form.AppField>
      </div>
      {save.error ? (
        <FormMessage>{getBillingErrorMessage(save.error)}</FormMessage>
      ) : save.isSuccess ? (
        <FormMessage tone="success">Die Angaben sind gespeichert.</FormMessage>
      ) : null}
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-4">Angaben speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

/** What the law and the clients need on every invoice. */
export function BillingSettingsPanel() {
  const { data, error } = useBillingSettings()
  return (
    <Panel title="Rechnungsangaben">
      {error ? (
        <div className="p-5">
          <FormMessage>{getBillingErrorMessage(error)}</FormMessage>
        </div>
      ) : data ? (
        <SettingsForm settings={data.settings} />
      ) : (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      )}
    </Panel>
  )
}
