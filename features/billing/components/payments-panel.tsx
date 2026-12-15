"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { useAddPayment, useReversePayment } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import type { InvoiceDetail, Payment } from "@/features/billing/types/billing"
import { paymentFormSchema } from "@/features/billing/types/forms"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { getToday } from "@/features/clients/lib/retention"
import { useAppForm } from "@/hooks/use-app-form"
import { formatDate } from "@/lib/format-date"
import { formatMoney, toMoneyInput } from "@/lib/money"
import { cn } from "@/lib/utils"

function PaymentForm({ invoice, onDone }: { invoice: InvoiceDetail; onDone: () => void }) {
  const add = useAddPayment(invoice.id)
  const form = useAppForm({
    defaultValues: {
      kind: (invoice.open < 0 ? "refunded" : "received") as "received" | "refunded",
      amount: invoice.open ? toMoneyInput(Math.abs(invoice.open)) : "",
      paidOn: getToday(),
      note: "",
    },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: paymentFormSchema },
    onSubmit: async ({ value }) => {
      try {
        await add.mutateAsync(paymentFormSchema.parse(value))
      } catch {
        return // Shown through `add.error`.
      }
      onDone()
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
      {add.error ? <FormMessage>{getBillingErrorMessage(add.error)}</FormMessage> : null}
      <form.AppField name="kind">
        {(field) => (
          <field.SelectField
            label="Art"
            options={[
              { value: "received", label: "Zahlungseingang" },
              { value: "refunded", label: "Erstattung an den Mandanten" },
            ]}
          />
        )}
      </form.AppField>
      <div className="grid gap-5 sm:grid-cols-2">
        <form.AppField name="amount">
          {(field) => <field.TextField label="Betrag in €" />}
        </form.AppField>
        <form.AppField name="paidOn">
          {(field) => <field.TextField label="Datum" type="date" max={getToday()} />}
        </form.AppField>
      </div>
      <form.AppField name="note">
        {(field) => <field.TextField label="Notiz (optional)" />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>Zahlung buchen</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

function PaymentRow({
  invoiceId,
  payment,
  canReverse,
}: {
  invoiceId: string
  payment: Payment
  canReverse: boolean
}) {
  const [isReversing, setIsReversing] = React.useState(false)
  const reverse = useReversePayment(invoiceId)
  const { amount, paidOn, note, createdBy, reversedBy } = payment
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 border-t px-5 py-3 text-sm first:border-t-0">
      <div className="min-w-0">
        <p>
          {amount < 0 ? "Erstattung" : "Zahlungseingang"} vom {formatDate(paidOn)}
        </p>
        <p className="mt-0.5 break-words text-muted-foreground">
          {[note, `Gebucht von ${createdBy}`, reversedBy ? `Storniert von ${reversedBy}` : ""]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {canReverse && !reversedBy ? (
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Zahlung vom ${formatDate(paidOn)} stornieren`}
            onClick={() => setIsReversing(true)}
          >
            Stornieren
          </Button>
        ) : null}
        <p className={cn("tabular-nums", reversedBy && "text-muted-foreground line-through")}>
          {formatMoney(amount)}
        </p>
      </div>
      <ConfirmDialog
        title="Zahlung stornieren?"
        description="Die Buchung bleibt sichtbar, zählt aber nicht mehr."
        confirmLabel="Zahlung stornieren"
        error={reverse.error ? getBillingErrorMessage(reverse.error) : undefined}
        isPending={reverse.isPending}
        open={isReversing}
        onOpenChange={setIsReversing}
        onConfirm={() =>
          reverse.mutate(payment.id, { onSuccess: () => setIsReversing(false) })
        }
      />
    </li>
  )
}

export function PaymentsPanel({ invoice }: { invoice: InvoiceDetail }) {
  const [isAdding, setIsAdding] = React.useState(false)
  const canPay = invoice.status === "issued" && !invoice.settledBy
  return (
    <Panel
      title="Zahlungen"
      action={
        canPay ? (
          <Button variant="outline" size="sm" onClick={() => setIsAdding(true)}>
            Zahlung erfassen
          </Button>
        ) : null
      }
    >
      {invoice.payments.length ? (
        <ul aria-label="Zahlungen">
          {invoice.payments.map((payment) => (
            <PaymentRow
              key={payment.id}
              invoiceId={invoice.id}
              payment={payment}
              canReverse={canPay}
            />
          ))}
        </ul>
      ) : (
        <PanelEmpty>Noch keine Zahlungen.</PanelEmpty>
      )}
      {canPay ? (
        <p className="border-t px-5 py-3.5 text-right text-sm font-semibold tabular-nums">
          {invoice.open < 0
            ? `Zu erstatten: ${formatMoney(-invoice.open)}`
            : `Noch offen: ${formatMoney(invoice.open)}`}
        </p>
      ) : null}
      <FormDialog
        title="Zahlung erfassen"
        description={`Für die Rechnung ${invoice.number ?? ""}.`}
        open={isAdding}
        onOpenChange={setIsAdding}
      >
        <PaymentForm invoice={invoice} onDone={() => setIsAdding(false)} />
      </FormDialog>
    </Panel>
  )
}
