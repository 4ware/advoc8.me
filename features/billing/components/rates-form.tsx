"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import type { useSaveClientRates } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import type { Rates } from "@/features/billing/types/billing"
import { ratesFormSchema, toRatesForm } from "@/features/billing/types/forms"
import { memberPositions, positionLabels } from "@/features/team/types/team"
import { useAppForm } from "@/hooks/use-app-form"
import { toMoneyInput } from "@/lib/money"

/** One hourly rate per position. */
export function RatesForm({
  rates,
  usualRates,
  description,
  canApply = false,
  save,
}: {
  rates: Rates
  /** Shown where a rate is left empty. */
  usualRates?: Rates
  description: string
  /** Offers to change times already recorded. */
  canApply?: boolean
  save: ReturnType<typeof useSaveClientRates>
}) {
  const form = useAppForm({
    defaultValues: toRatesForm(rates),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: ratesFormSchema },
    onSubmit: async ({ value }) => {
      await save.mutateAsync(ratesFormSchema.parse(value)).catch(() => {}) // Shown below.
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
      <p className="max-w-prose text-sm text-muted-foreground">{description}</p>
      <div className="grid gap-5 sm:grid-cols-3">
        {memberPositions.map((position) => {
          const usual = usualRates?.[position]
          return (
            <form.AppField key={position} name={position}>
              {(field) => (
                <field.TextField
                  label={`${positionLabels[position]} in €`}
                  placeholder={usual ? `Üblich: ${toMoneyInput(usual)}` : "Kein Satz"}
                />
              )}
            </form.AppField>
          )
        })}
      </div>
      {canApply ? (
        <form.AppField name="applyRate">
          {(field) => (
            <field.CheckboxField
              label="Auch für bereits erfasste Zeiten übernehmen"
              description="Überschreibt auch von Hand eingetragene Sätze. Zeiten in Rechnungen und Entwürfen bleiben unverändert."
            />
          )}
        </form.AppField>
      ) : null}
      {save.error ? (
        <FormMessage>{getBillingErrorMessage(save.error)}</FormMessage>
      ) : save.isSuccess ? (
        <FormMessage tone="success">Die Stundensätze sind gespeichert.</FormMessage>
      ) : null}
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-4">
          Stundensätze speichern
        </form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
