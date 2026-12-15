"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { Panel } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Button } from "@/components/ui/button"
import { DraftEditor } from "@/features/billing/components/draft-editor"
import { InvoiceStatusBadge } from "@/features/billing/components/invoice-items"
import { InvoiceTotals, LineRow } from "@/features/billing/components/invoice-totals"
import { PaymentsPanel } from "@/features/billing/components/payments-panel"
import { useCancelInvoice, useInvoice } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import {
  activityLabels,
  cancelInvoiceSchema,
  invoiceKindLabels,
  type InvoiceDetail,
} from "@/features/billing/types/billing"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { useAppForm } from "@/hooks/use-app-form"
import { formatDate } from "@/lib/format-date"
import { formatDuration } from "@/lib/format-duration"
import { formatMoney } from "@/lib/money"

function CancelForm({ invoice }: { invoice: InvoiceDetail }) {
  const cancel = useCancelInvoice(invoice.id)
  const router = useRouter()
  const form = useAppForm({
    defaultValues: { reason: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: cancelInvoiceSchema },
    onSubmit: async ({ value }) => {
      try {
        const { id } = await cancel.mutateAsync(cancelInvoiceSchema.parse(value).reason)
        router.push(`/billing/${id}`)
      } catch {
        // Shown through `cancel.error`.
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
      {cancel.error ? <FormMessage>{getBillingErrorMessage(cancel.error)}</FormMessage> : null}
      <form.AppField name="reason">
        {(field) => <field.TextareaField label="Grund (nur für die Kanzlei)" />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>Verbindlich stornieren</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

function IssuedInvoice({ invoice }: { invoice: InvoiceDetail }) {
  const { calculation, related, settledBy } = invoice
  const isCancellation = invoice.kind === "cancellation"
  return (
    <div className="flex flex-col gap-5">
      {related ? (
        <p className="text-sm">
          {isCancellation ? "Storniert die Rechnung " : "Storniert durch "}
          <TextLink href={`/billing/${related.id}`}>{related.number}</TextLink>
          {invoice.cancelReason ? `. Grund: ${invoice.cancelReason}` : ""}
        </p>
      ) : null}
      {settledBy ? (
        <p className="text-sm">
          Verrechnet in der Schlussrechnung{" "}
          <TextLink href={`/billing/${settledBy.id}`}>{settledBy.number}</TextLink>.
        </p>
      ) : null}
      <Panel title="Positionen">
        <ul aria-label="Positionen">
          {calculation.lines.map((line, index) => (
            <LineRow
              key={index}
              title={`${line.vv} ${line.label}`.trim()}
              detail={line.detail}
              amount={line.amount}
            />
          ))}
          {calculation.times.map((time) => (
            <LineRow
              key={time.id}
              title={time.description}
              detail={`${formatDate(time.performedOn)} · ${activityLabels[time.activity]} · ${time.userName} · ${formatDuration(time.minutes)} zu ${formatMoney(time.hourlyRate)}`}
              amount={time.amount}
            />
          ))}
        </ul>
        <div className="border-t">
          <InvoiceTotals calculation={calculation} />
        </div>
      </Panel>
      {isCancellation ? null : <PaymentsPanel invoice={invoice} />}
    </div>
  )
}

/** A draft to work on, or an issued invoice with its payments. */
export function InvoiceView({ invoiceId }: { invoiceId: string }) {
  const { data: invoice, error, isPending } = useInvoice(invoiceId)
  const [isCancelling, setIsCancelling] = React.useState(false)

  if (!invoice) {
    return (
      <div className="flex flex-col items-start gap-4">
        {isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Rechnung wird geladen …
          </p>
        ) : (
          <FormMessage>{getBillingErrorMessage(error)}</FormMessage>
        )}
        <TextLink href="/billing">Zurück zur Abrechnung</TextLink>
      </div>
    )
  }

  const canCancel =
    invoice.status === "issued" && invoice.kind !== "cancellation" && !invoice.settledBy
  return (
    <>
      <PageHeading
        title={`${invoiceKindLabels[invoice.kind]} ${invoice.number ?? ""}`.trim()}
        description={
          <div className="flex flex-wrap items-center gap-2">
            <InvoiceStatusBadge item={invoice} />
            <span>{invoice.clientName}</span>
            <span>
              Akte {invoice.caseReference}{" "}
              <TextLink href={`/cases/${invoice.caseId}?tab=billing`}>{invoice.caseTitle}</TextLink>
            </span>
            {invoice.issuedOn ? <span>Vom {formatDate(invoice.issuedOn)}</span> : null}
            {invoice.open > 0 && invoice.dueOn ? (
              <span>Fällig am {formatDate(invoice.dueOn)}</span>
            ) : null}
          </div>
        }
      >
        {invoice.documentId ? (
          <Button
            className="h-10 px-4"
            render={<Link href={`/documents/${invoice.documentId}`} />}
          >
            PDF ansehen und freigeben
          </Button>
        ) : null}
        {canCancel ? (
          <Button variant="outline" className="h-10 px-4" onClick={() => setIsCancelling(true)}>
            Rechnung stornieren
          </Button>
        ) : null}
      </PageHeading>
      <FormDialog
        title="Rechnung stornieren?"
        description="Es entsteht eine Stornorechnung mit eigener Nummer. Zeiten und Vorschüsse lassen sich danach neu abrechnen."
        open={isCancelling}
        onOpenChange={setIsCancelling}
      >
        <CancelForm invoice={invoice} />
      </FormDialog>
      <div className="mt-7">
        {invoice.draft ? (
          <DraftEditor invoice={invoice} initialDraft={invoice.draft} />
        ) : (
          <IssuedInvoice invoice={invoice} />
        )}
      </div>
    </>
  )
}
