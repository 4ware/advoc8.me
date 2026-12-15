"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { Button } from "@/components/ui/button"
import { findFrameFee, frameFees, valueFees } from "@/features/billing/lib/fee-schedule"
import type { InvoiceItem } from "@/features/billing/types/billing"
import {
  itemFormSchema,
  suggestForChoice,
  toItemForm,
  toRateInput,
} from "@/features/billing/types/forms"
import { useAppForm } from "@/hooks/use-app-form"
import { formatMoney } from "@/lib/money"

const choices = [
  ...valueFees.map(({ vv, label }) => ({ value: `value-fee:${vv}`, label: `${vv} ${label}` })),
  { value: "credit", label: "Anrechnung der Geschäftsgebühr (Vorb. 3 Abs. 4)" },
  ...frameFees.map(({ vv, label }) => ({ value: `frame-fee:${vv}`, label: `${vv} ${label}` })),
  { value: "copies", label: "7000 Kopien und Ausdrucke (schwarz-weiß)" },
  { value: "postal", label: "7002 Pauschale für Post und Telekommunikation" },
  { value: "distance", label: "7003 Fahrtkosten mit dem eigenen Kraftfahrzeug" },
  { value: "absence", label: "7005 Tage- und Abwesenheitsgeld" },
  { value: "custom", label: "Freie Position" },
]

function getHint(choice: string) {
  const [type, vv] = choice.split(":")
  if (type === "credit") {
    return "Angerechnet wird die Hälfte der Geschäftsgebühr, höchstens 0,75, nach dem Wert, der auch Gegenstand des gerichtlichen Verfahrens ist."
  }
  if (type === "postal") {
    return "20 % der Gebühren, die darüber stehen, höchstens 20 €. Je Angelegenheit eine Pauschale."
  }
  if (vv === "2300") {
    return "Mehr als 1,3 nur, wenn die Tätigkeit umfangreich oder schwierig war."
  }
  const frame = findFrameFee(vv)
  if (frame) {
    return `Rahmen ${formatMoney(frame.min)} bis ${formatMoney(frame.max)}. Vorgeschlagen ist die Mittelgebühr; maßgeblich sind die Kriterien des § 14 RVG.`
  }
  const fee = valueFees.find((entry) => entry.vv === vv)
  if (!fee) return ""
  return fee.min === undefined
    ? `Fester Satz ${toRateInput(fee.rate)}.`
    : `Satz ${toRateInput(fee.min)} bis ${toRateInput(fee.max ?? fee.rate)}.`
}

/** Adds a line to a draft or changes one. */
export function ItemForm({
  item,
  disputeValue,
  onSave,
  onCancel,
}: {
  item: InvoiceItem | null
  disputeValue: number | null
  onSave: (item: InvoiceItem) => void
  onCancel: () => void
}) {
  const form = useAppForm({
    defaultValues: toItemForm(item, disputeValue),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: itemFormSchema },
    onSubmit: ({ value }) => onSave(itemFormSchema.parse(value)),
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
      <form.AppField
        name="choice"
        listeners={{
          onChange: ({ value }) => {
            const { rate, amount } = suggestForChoice(value)
            if (rate !== undefined) form.setFieldValue("rate", rate)
            if (amount !== undefined) form.setFieldValue("amount", amount)
          },
        }}
      >
        {(field) => <field.SelectField label="Position" options={choices} />}
      </form.AppField>
      <form.Subscribe selector={({ values }) => values.choice}>
        {(choice) => {
          const [type] = choice.split(":")
          const hint = getHint(choice)
          return (
            <>
              {hint ? <p className="-mt-2 text-sm text-muted-foreground">{hint}</p> : null}
              {type === "custom" ? (
                <form.AppField name="label">
                  {(field) => <field.TextField label="Bezeichnung" />}
                </form.AppField>
              ) : null}
              {type === "value-fee" || type === "credit" ? (
                <div className="grid gap-5 sm:grid-cols-2">
                  <form.AppField name="value">
                    {(field) => <field.TextField label="Gegenstandswert in €" />}
                  </form.AppField>
                  <form.AppField name="rate">
                    {(field) => <field.TextField label="Satz" />}
                  </form.AppField>
                </div>
              ) : null}
              {type === "frame-fee" || type === "custom" ? (
                <form.AppField name="amount">
                  {(field) => <field.TextField label="Betrag in € (netto)" />}
                </form.AppField>
              ) : null}
              {type === "copies" || type === "distance" ? (
                <form.AppField name="count">
                  {(field) => (
                    <field.TextField
                      label={type === "copies" ? "Anzahl Seiten" : "Gefahrene Kilometer"}
                    />
                  )}
                </form.AppField>
              ) : null}
              {type === "absence" ? (
                <form.AppField name="duration">
                  {(field) => (
                    <field.SelectField
                      label="Abwesenheit"
                      options={[
                        { value: "short", label: "Bis 4 Stunden (30 €)" },
                        { value: "medium", label: "Mehr als 4 bis 8 Stunden (50 €)" },
                        { value: "long", label: "Mehr als 8 Stunden (80 €)" },
                      ]}
                    />
                  )}
                </form.AppField>
              ) : null}
              {type === "custom" ? (
                <form.AppField name="taxable">
                  {(field) => (
                    <field.CheckboxField
                      label="Mit Umsatzsteuer"
                      description="Ohne nur bei durchlaufenden Posten, zum Beispiel Gerichtskosten, die der Mandant schuldet."
                    />
                  )}
                </form.AppField>
              ) : null}
              {type === "value-fee" || type === "frame-fee" || type === "credit" ? (
                <form.AppField name="note">
                  {(field) => <field.TextField label="Zusatz (optional)" />}
                </form.AppField>
              ) : null}
            </>
          )
        }}
      </form.Subscribe>
      <div className="flex flex-wrap gap-2">
        <form.AppForm>
          <form.SubmitButton className="w-auto px-4">
            {item ? "Position ändern" : "Position hinzufügen"}
          </form.SubmitButton>
        </form.AppForm>
        <Button type="button" variant="outline" className="h-10 px-4" onClick={onCancel}>
          Abbrechen
        </Button>
      </div>
    </form>
  )
}
