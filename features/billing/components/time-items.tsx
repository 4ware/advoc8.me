"use client"

import * as React from "react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { TextLink } from "@/components/text-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { TimeForm } from "@/features/billing/components/time-form"
import { useDeleteTime } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import { activityLabels, type TimeEntry } from "@/features/billing/types/billing"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { formatDate } from "@/lib/format-date"
import { formatDuration } from "@/lib/format-duration"
import { formatMoney } from "@/lib/money"

function TimeRow({ entry, showCase }: { entry: TimeEntry; showCase: boolean }) {
  const [isEditing, setIsEditing] = React.useState(false)
  const [isDeleting, setIsDeleting] = React.useState(false)
  const remove = useDeleteTime(entry.id)
  const name = `${activityLabels[entry.activity]} vom ${formatDate(entry.performedOn)}`
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 border-t px-5 py-3.5 text-sm first:border-t-0">
      <div className="min-w-0 flex-1 basis-64">
        <p className="break-words whitespace-pre-line">{entry.description}</p>
        <p className="mt-0.5 text-muted-foreground">
          {formatDate(entry.performedOn)} · {activityLabels[entry.activity]} · {entry.userName}
        </p>
        {!showCase ? null : entry.caseId ? (
          <p className="mt-0.5 text-muted-foreground">
            {entry.caseReference}{" "}
            <TextLink href={`/cases/${entry.caseId}?tab=billing`}>{entry.caseTitle}</TextLink>
          </p>
        ) : (
          <p className="mt-0.5 text-muted-foreground">
            Ohne Akte ·{" "}
            <TextLink href={`/clients/${entry.clientId}?tab=times`}>{entry.clientName}</TextLink>
          </p>
        )}
      </div>
      <div className="ml-auto flex flex-col items-end gap-1">
        <p className="font-medium tabular-nums">{formatDuration(entry.minutes)}</p>
        {entry.billable ? (
          <p className="text-xs text-muted-foreground">{formatMoney(entry.hourlyRate)} je Std.</p>
        ) : (
          <Badge variant="outline">Nicht abrechenbar</Badge>
        )}
        {entry.invoiceId ? (
          <span className="text-xs">
            <TextLink href={`/billing/${entry.invoiceId}`}>Zur Rechnung</TextLink>
          </span>
        ) : null}
        {entry.canEdit ? (
          <div className="-mr-2.5 flex">
            <Button
              variant="ghost"
              size="sm"
              aria-label={`${name} bearbeiten`}
              onClick={() => setIsEditing(true)}
            >
              Bearbeiten
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`${name} löschen`}
              onClick={() => setIsDeleting(true)}
            >
              Löschen
            </Button>
          </div>
        ) : null}
      </div>
      <FormDialog
        title="Zeit bearbeiten"
        description={
          entry.caseId ? `Akte ${entry.caseReference}` : `${entry.clientName}, noch ohne Akte`
        }
        open={isEditing}
        onOpenChange={setIsEditing}
      >
        <TimeForm
          caseId={entry.caseId ?? undefined}
          clientId={entry.clientId}
          entry={entry}
          onDone={() => setIsEditing(false)}
        />
      </FormDialog>
      <ConfirmDialog
        title="Zeit löschen?"
        description={
          entry.caseId
            ? "Im Verlauf der Akte bleiben nur Tätigkeit und Dauer stehen."
            : "Der Eintrag lässt sich nicht wiederherstellen."
        }
        confirmLabel="Löschen"
        error={remove.error ? getBillingErrorMessage(remove.error) : undefined}
        isPending={remove.isPending}
        open={isDeleting}
        onOpenChange={setIsDeleting}
        onConfirm={() => remove.mutate(undefined)}
      />
    </li>
  )
}

export function TimeItems({
  entries,
  showCase = true,
}: {
  entries: TimeEntry[]
  showCase?: boolean
}) {
  return (
    <ul aria-label="Zeiten">
      {entries.map((entry) => (
        <TimeRow key={entry.id} entry={entry} showCase={showCase} />
      ))}
    </ul>
  )
}

/** Sums of everything found, even if the list is cut off. */
export function TimeSums({
  data,
}: {
  data: { entries: TimeEntry[]; total: number; minutes: number; billableMinutes: number }
}) {
  return (
    <p className="text-sm text-muted-foreground">
      {formatDuration(data.minutes)} insgesamt, davon {formatDuration(data.billableMinutes)}{" "}
      abrechenbar.
      {data.total > data.entries.length
        ? ` Angezeigt werden die neuesten ${data.entries.length} von ${data.total} Einträgen.`
        : ""}
    </p>
  )
}
