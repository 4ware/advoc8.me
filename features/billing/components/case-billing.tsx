"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Button } from "@/components/ui/button"
import { InvoiceItems } from "@/features/billing/components/invoice-items"
import { TermsPanel } from "@/features/billing/components/terms-panel"
import { TimeForm } from "@/features/billing/components/time-form"
import { TimeItems, TimeSums } from "@/features/billing/components/time-items"
import { TimerActions, TimerClock } from "@/features/billing/components/timer-parts"
import {
  useCreateInvoice,
  useInvoices,
  useTerms,
  useTimers,
  useTimes,
} from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import { INVOICE_LIST_LIMIT } from "@/features/billing/types/billing"
import type { CaseDetail } from "@/features/cases/types/case"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { formatDuration } from "@/lib/format-duration"

function TimerPanel({ item }: { item: CaseDetail }) {
  const { data, error } = useTimers()
  const timer = data?.timers.find(({ caseId }) => caseId === item.id)
  const canStart = item.status !== "closed"
  if (!canStart && !timer && !error) return null
  return (
    <Panel title="Timer">
      {error ? (
        <div className="p-5">
          <FormMessage>{getBillingErrorMessage(error)}</FormMessage>
        </div>
      ) : !data ? (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-[28px] leading-none font-semibold tracking-[-0.8px]">
              {timer ? (
                <TimerClock key={data.readAt} timer={timer} readAt={data.readAt} />
              ) : (
                "0:00:00"
              )}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              {timer
                ? timer.isRunning
                  ? "Läuft weiter, auch wenn Sie die Seite schließen."
                  : "Angehalten"
                : "Ein Start hält Ihren Timer in einer anderen Akte an."}
            </p>
          </div>
          <TimerActions
            caseId={item.id}
            timer={timer}
            readAt={data.readAt}
            canStart={canStart}
          />
        </div>
      )}
    </Panel>
  )
}

/** Time without a case is on no invoice, so it is pointed out before one is written. */
function UnassignedHint({ clientId }: { clientId: string }) {
  const { data } = useTimes({ clientId, state: "unassigned" })
  if (!data?.total) return null
  return (
    <p className="border-t px-5 py-3.5 text-sm text-muted-foreground">
      Beim Mandanten sind {formatDuration(data.minutes)} ohne Akte erfasst.{" "}
      <TextLink href={`/clients/${clientId}?tab=times`}>Ansehen und zuordnen</TextLink>
    </p>
  )
}

function TimesPanel({ caseId, clientId }: { caseId: string; clientId: string }) {
  const { data, error } = useTimes({ caseId })
  const [isAdding, setIsAdding] = React.useState(false)
  return (
    <Panel
      title="Zeiten"
      action={
        <Button variant="outline" size="sm" onClick={() => setIsAdding(true)}>
          Zeit erfassen
        </Button>
      }
    >
      {error ? (
        <div className="p-5">
          <FormMessage>{getBillingErrorMessage(error)}</FormMessage>
        </div>
      ) : !data ? (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      ) : data.entries.length ? (
        <>
          <TimeItems entries={data.entries} showCase={false} />
          <div className="border-t px-5 py-3.5">
            <TimeSums data={data} />
          </div>
        </>
      ) : (
        <PanelEmpty>Noch keine Zeiten erfasst.</PanelEmpty>
      )}
      <UnassignedHint clientId={clientId} />
      <FormDialog
        title="Zeit erfassen"
        description="Für Tätigkeiten, bei denen kein Timer lief."
        open={isAdding}
        onOpenChange={setIsAdding}
      >
        <TimeForm caseId={caseId} onDone={() => setIsAdding(false)} />
      </FormDialog>
    </Panel>
  )
}

function InvoicesPanel({ caseId }: { caseId: string }) {
  const { data, error } = useInvoices({ view: "all", caseId })
  const { data: terms } = useTerms(caseId)
  const create = useCreateInvoice()
  const router = useRouter()
  const kinds = [
    { kind: "advance", label: "Vorschuss" },
    ...(terms?.model === "hourly" ? [{ kind: "interim", label: "Zwischenrechnung" } as const] : []),
    { kind: "final", label: "Schlussrechnung" },
  ] as const
  return (
    <Panel
      title="Rechnungen"
      action={
        <div className="flex flex-wrap gap-2">
          {kinds.map(({ kind, label }) => (
            <Button
              key={kind}
              variant="outline"
              size="sm"
              disabled={create.isPending || create.isSuccess}
              aria-label={`${label} entwerfen`}
              onClick={() =>
                create.mutate(
                  { caseId, kind },
                  { onSuccess: ({ id }) => router.push(`/billing/${id}`) }
                )
              }
            >
              {label}
            </Button>
          ))}
        </div>
      }
    >
      {error || create.error ? (
        <div className="p-5">
          <FormMessage>{getBillingErrorMessage(create.error ?? error)}</FormMessage>
        </div>
      ) : null}
      {data?.invoices.length ? (
        <InvoiceItems invoices={data.invoices} showCase={false} />
      ) : data ? (
        <PanelEmpty>Noch keine Rechnungen.</PanelEmpty>
      ) : error ? null : (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      )}
      {data && data.total > INVOICE_LIST_LIMIT ? (
        <PanelEmpty>
          {INVOICE_LIST_LIMIT} von {data.total} Rechnungen.
        </PanelEmpty>
      ) : null}
    </Panel>
  )
}

/** Timer, fee agreement, times and invoices of a case. */
export function CaseBilling({ item }: { item: CaseDetail }) {
  return (
    <div className="flex flex-col gap-5">
      <TimerPanel item={item} />
      <TermsPanel caseId={item.id} />
      <TimesPanel caseId={item.id} clientId={item.clientId} />
      <InvoicesPanel caseId={item.id} />
    </div>
  )
}
