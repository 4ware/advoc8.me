"use client"

import * as React from "react"
import { ArrowDownIcon, ArrowUpIcon, PencilIcon, Trash2Icon } from "lucide-react"
import { useRouter } from "next/navigation"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { InvoiceTotals, LineRow } from "@/features/billing/components/invoice-totals"
import { ItemForm } from "@/features/billing/components/item-form"
import {
  useDiscardDraft,
  useIssueInvoice,
  useSaveDraft,
} from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import { calculateInvoice } from "@/features/billing/lib/calculate"
import { FEE_SCHEDULE_SINCE } from "@/features/billing/lib/fee-schedule"
import {
  activityLabels,
  invoiceKindLabels,
  type DraftInput,
  type InvoiceDetail,
  type InvoiceItem,
} from "@/features/billing/types/billing"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { getToday } from "@/features/clients/lib/retention"
import { formatDate } from "@/lib/format-date"
import { formatDuration } from "@/lib/format-duration"
import { formatMoney } from "@/lib/money"

/** Things to check before issuing that no calculation can decide. */
function Hints({ invoice, items }: { invoice: InvoiceDetail; items: InvoiceItem[] }) {
  const usesRvg = items.some(({ type }) => type === "value-fee" || type === "frame-fee")
  const { model, agreedOn } = invoice.terms
  const hints = [
    !invoice.hasSettings ? (
      <>
        Es fehlen die Rechnungsangaben Ihrer Kanzlei.{" "}
        <TextLink href="/organization">Jetzt ergänzen</TextLink>
      </>
    ) : null,
    !invoice.hasAddress ? (
      <>
        Beim Mandanten fehlt die vollständige Anschrift.{" "}
        <TextLink href={`/clients/${invoice.clientId}`}>Stammdaten öffnen</TextLink>
      </>
    ) : null,
    usesRvg && invoice.caseOpenedOn < FEE_SCHEDULE_SINCE
      ? `Die Akte besteht seit ${formatDate(invoice.caseOpenedOn)}. Für Aufträge vor dem 1. Juni 2025 gelten die früheren, niedrigeren Gebühren (§ 60 RVG). Hier wird nach der aktuellen Tabelle gerechnet.`
      : null,
    model !== "rvg" && !agreedOn
      ? "Für die vereinbarte Vergütung ist noch kein Datum der Vereinbarung eingetragen (Textform, § 3a RVG)."
      : null,
    invoice.isCompany
      ? "Der Mandant ist ein Unternehmen. Für Leistungen ab 2027 kann eine E-Rechnung Pflicht sein; hier entsteht eine PDF-Rechnung."
      : null,
  ].filter(Boolean)
  return hints.length ? (
    <ul aria-label="Bitte prüfen" className="flex flex-col gap-2 rounded-[8px] border bg-wash p-5 text-sm">
      {hints.map((hint, index) => (
        <li key={index}>{hint}</li>
      ))}
    </ul>
  ) : null
}

function IconButton({
  label,
  ...props
}: { label: string } & Pick<
  React.ComponentProps<typeof Button>,
  "disabled" | "onClick" | "children"
>) {
  return <Button variant="ghost" size="icon" aria-label={label} title={label} {...props} />
}

function ItemsPanel({
  items,
  lines,
  disputeValue,
  onChange,
}: {
  items: InvoiceItem[]
  lines: InvoiceDetail["calculation"]["lines"]
  disputeValue: number | null
  onChange: (items: InvoiceItem[]) => void
}) {
  /** Position being edited; the length of the list for a new one. */
  const [editing, setEditing] = React.useState<number | null>(null)
  const move = (from: number, to: number) => {
    const next = [...items]
    next.splice(to, 0, ...next.splice(from, 1))
    onChange(next)
  }
  return (
    <Panel
      title="Positionen"
      action={
        <Button variant="outline" size="sm" onClick={() => setEditing(items.length)}>
          Position hinzufügen
        </Button>
      }
    >
      {lines.length ? (
        <ul aria-label="Positionen">
          {lines.map((line, index) => {
            const title = `${line.vv} ${line.label}`.trim()
            return (
              <LineRow
                key={index}
                title={title}
                detail={[line.detail, line.taxable ? "" : "Ohne Umsatzsteuer"]
                  .filter(Boolean)
                  .join(" · ")}
                amount={line.amount}
              >
                <div className="flex">
                  <IconButton
                    label={`${title} nach oben`}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowUpIcon aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    label={`${title} nach unten`}
                    disabled={index === lines.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowDownIcon aria-hidden="true" />
                  </IconButton>
                  <IconButton label={`${title} bearbeiten`} onClick={() => setEditing(index)}>
                    <PencilIcon aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    label={`${title} entfernen`}
                    onClick={() => onChange(items.filter((_, position) => position !== index))}
                  >
                    <Trash2Icon aria-hidden="true" />
                  </IconButton>
                </div>
              </LineRow>
            )
          })}
        </ul>
      ) : (
        <PanelEmpty>Noch keine Positionen.</PanelEmpty>
      )}
      <FormDialog
        title={editing !== null && items[editing] ? "Position ändern" : "Position hinzufügen"}
        description="Gebühren und Auslagen nach dem Vergütungsverzeichnis (VV RVG) oder frei."
        open={editing !== null}
        onOpenChange={(isOpen) => (isOpen ? null : setEditing(null))}
      >
        {editing === null ? null : (
          <ItemForm
            item={items[editing] ?? null}
            disputeValue={disputeValue}
            onCancel={() => setEditing(null)}
            onSave={(item) => {
              onChange(items.toSpliced(editing, 1, item))
              setEditing(null)
            }}
          />
        )}
      </FormDialog>
    </Panel>
  )
}

function TimesPanel({
  times,
  entryIds,
  onChange,
}: {
  times: InvoiceDetail["availableTimes"]
  entryIds: string[]
  onChange: (entryIds: string[]) => void
}) {
  const id = React.useId()
  return (
    <Panel title="Zeiten">
      <ul aria-label="Zeiten">
        {times.map((time) => (
          <li
            key={time.id}
            className="flex items-start gap-3 border-t px-5 py-3 text-sm first:border-t-0"
          >
            <Checkbox
              id={`${id}-${time.id}`}
              className="mt-0.5"
              checked={entryIds.includes(time.id)}
              onCheckedChange={(checked) =>
                onChange(
                  checked === true
                    ? [...entryIds, time.id]
                    : entryIds.filter((entryId) => entryId !== time.id)
                )
              }
            />
            <label htmlFor={`${id}-${time.id}`} className="min-w-0 flex-1">
              <span className="break-words whitespace-pre-line">{time.description}</span>
              <span className="mt-0.5 block text-muted-foreground">
                {formatDate(time.performedOn)} · {activityLabels[time.activity]} ·{" "}
                {formatDuration(time.minutes)} zu {formatMoney(time.hourlyRate)}
              </span>
            </label>
            <span className="text-right tabular-nums">{formatMoney(time.amount)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function DetailsPanel({
  draft,
  onChange,
}: {
  draft: DraftInput
  onChange: (change: Partial<DraftInput>) => void
}) {
  const id = React.useId()
  return (
    <Panel title="Angaben zur Rechnung">
      <div className="flex flex-col gap-5 p-5">
        <div className="grid gap-5 sm:grid-cols-2">
          {(
            [
              ["serviceFrom", "Leistungszeitraum von"],
              ["serviceTo", "Leistungszeitraum bis"],
            ] as const
          ).map(([name, label]) => (
            <Field key={name} className="gap-2">
              <FieldLabel htmlFor={`${id}-${name}`}>{label}</FieldLabel>
              <Input
                id={`${id}-${name}`}
                type="date"
                className="h-10"
                value={draft[name]}
                onChange={(event) => onChange({ [name]: event.target.value })}
              />
            </Field>
          ))}
        </div>
        <Field className="gap-2">
          <FieldLabel htmlFor={`${id}-introduction`}>Einleitung (optional)</FieldLabel>
          <Textarea
            id={`${id}-introduction`}
            className="min-h-20"
            maxLength={2000}
            value={draft.introduction}
            onChange={(event) => onChange({ introduction: event.target.value })}
          />
        </Field>
      </div>
    </Panel>
  )
}

/** Changes a draft, with the totals the server will also come to. */
export function DraftEditor({
  invoice,
  initialDraft,
}: {
  invoice: InvoiceDetail
  initialDraft: DraftInput
}) {
  const [draft, setDraft] = React.useState(initialDraft)
  const [isIssuing, setIsIssuing] = React.useState(false)
  const [isDiscarding, setIsDiscarding] = React.useState(false)
  const [isSaved, setIsSaved] = React.useState(false)
  const save = useSaveDraft(invoice.id)
  const issue = useIssueInvoice(invoice.id)
  const discard = useDiscardDraft(invoice.id)
  const router = useRouter()

  const change = (values: Partial<DraftInput>) => {
    setDraft((current) => ({ ...current, ...values }))
    setIsSaved(false)
  }
  const calculation = calculateInvoice({
    items: draft.items,
    times: invoice.availableTimes.filter(({ id }) => draft.entryIds.includes(id)),
    vatRate: invoice.calculation.vatRate,
    deductions: invoice.calculation.deductions,
  })
  const kind = invoiceKindLabels[invoice.kind]

  return (
    <div className="flex flex-col gap-5">
      <Hints invoice={invoice} items={draft.items} />
      <ItemsPanel
        items={draft.items}
        lines={calculation.lines}
        disputeValue={invoice.terms.disputeValue}
        onChange={(items) => change({ items })}
      />
      {invoice.availableTimes.length ? (
        <TimesPanel
          times={invoice.availableTimes}
          entryIds={draft.entryIds}
          onChange={(entryIds) => change({ entryIds })}
        />
      ) : null}
      <DetailsPanel draft={draft} onChange={change} />
      <Panel title="Summe">
        <InvoiceTotals calculation={calculation} />
      </Panel>
      {save.error ? <FormMessage>{getBillingErrorMessage(save.error)}</FormMessage> : null}
      {isSaved ? <FormMessage tone="success">Der Entwurf ist gespeichert.</FormMessage> : null}
      <div className="flex flex-wrap gap-2">
        <Button className="h-10 px-4" onClick={() => setIsIssuing(true)}>
          Rechnung stellen
        </Button>
        <Button
          variant="outline"
          className="h-10 px-4"
          disabled={save.isPending}
          onClick={() => save.mutate(draft, { onSuccess: () => setIsSaved(true) })}
        >
          Entwurf speichern
        </Button>
        <Button variant="ghost" className="h-10 px-4" onClick={() => setIsDiscarding(true)}>
          Entwurf verwerfen
        </Button>
      </div>
      <FormDialog
        title={`${kind} stellen?`}
        description={`Die Rechnung über ${formatMoney(calculation.due)} erhält die nächste Nummer, das Datum ${formatDate(getToday())} und wird als PDF in der Akte abgelegt. Danach lässt sie sich nur noch stornieren.`}
        open={isIssuing}
        onOpenChange={setIsIssuing}
      >
        {issue.error ? <FormMessage>{getBillingErrorMessage(issue.error)}</FormMessage> : null}
        <Button
          className="h-10"
          disabled={issue.isPending}
          onClick={() => issue.mutate({ draft, expectedDue: calculation.due })}
        >
          {issue.isPending ? "Wird erstellt …" : "Verbindlich stellen"}
        </Button>
      </FormDialog>
      <ConfirmDialog
        title="Entwurf verwerfen?"
        description="Enthaltene Zeiten lassen sich danach wieder abrechnen."
        confirmLabel="Verwerfen"
        error={discard.error ? getBillingErrorMessage(discard.error) : undefined}
        isPending={discard.isPending || discard.isSuccess}
        open={isDiscarding}
        onOpenChange={setIsDiscarding}
        onConfirm={() =>
          discard.mutate(undefined, {
            onSuccess: () => router.replace(`/cases/${invoice.caseId}?tab=billing`),
          })
        }
      />
    </div>
  )
}
