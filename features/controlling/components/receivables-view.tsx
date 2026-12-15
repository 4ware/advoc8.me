"use client"

import { Panel } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { invoiceKindLabels } from "@/features/billing/types/billing"
import { BarList } from "@/features/controlling/components/bar-list"
import { FigureTable } from "@/features/controlling/components/figure-table"
import { Figures } from "@/features/controlling/components/figures"
import { QueryContent } from "@/features/controlling/components/query-panel"
import { useReceivables } from "@/features/controlling/hooks/use-controlling"
import { daysOrDash } from "@/features/controlling/lib/describe"
import { toEuros } from "@/features/controlling/lib/to-csv-value"
import { ageGroupLabels } from "@/features/controlling/types/controlling"
import { formatDate } from "@/lib/format-date"
import { formatMoney } from "@/lib/money"

/** Always as of today: an invoice is open now or it isn't. */
export function ReceivablesView({ today }: { today: string }) {
  const query = useReceivables()
  return (
    <QueryContent query={query}>
      {({ open, overdue, credit, byAge, invoices }) => (
        <>
          <Figures
            label="Offene Rechnungen"
            figures={[
              {
                label: "Offen (brutto)",
                value: formatMoney(open),
                note: `${invoices.length} ${invoices.length === 1 ? "Rechnung" : "Rechnungen"}`,
              },
              { label: "Davon überfällig", value: formatMoney(overdue) },
              ...(credit
                ? [
                    {
                      label: "Guthaben von Mandanten",
                      value: formatMoney(credit),
                      note: "Zu viel gezahlt, nicht mit offenen Beträgen verrechnet",
                    },
                  ]
                : []),
            ]}
          />
          <Panel title="Nach Fälligkeit">
            <BarList
              label="Offene Beträge nach Fälligkeit"
              bars={byAge.map(({ group, open, count }) => ({
                key: group,
                label: `${ageGroupLabels[group]} (${count})`,
                value: open,
                text: formatMoney(open),
              }))}
              empty=""
            />
          </Panel>
          <FigureTable
            title="Offene Rechnungen"
            rows={invoices}
            getKey={({ id }) => id}
            fileName={`Offene Rechnungen ${today}`}
            empty="Keine offenen Rechnungen."
            columns={[
              {
                label: "Rechnung",
                isText: true,
                cell: ({ id, kind, number }) => (
                  <TextLink href={`/billing/${id}`}>
                    {invoiceKindLabels[kind]} {number}
                  </TextLink>
                ),
                csv: ({ number }) => number,
                total: "Gesamt",
              },
              {
                label: "Mandant",
                isText: true,
                cell: ({ clientId, clientName }) => (
                  <TextLink href={`/clients/${clientId}`}>{clientName}</TextLink>
                ),
                csv: ({ clientName }) => clientName,
              },
              {
                label: "Akte",
                isText: true,
                cell: ({ caseReference }) => caseReference,
                csv: ({ caseReference }) => caseReference,
              },
              {
                label: "Fällig am",
                cell: ({ dueOn }) => formatDate(dueOn),
                csv: ({ dueOn }) => formatDate(dueOn),
              },
              {
                label: "Überfällig",
                csvLabel: "Tage überfällig",
                cell: ({ daysOverdue }) => (daysOverdue ? daysOrDash(daysOverdue) : "Nein"),
                csv: ({ daysOverdue }) => daysOverdue,
              },
              {
                label: "Offen",
                csvLabel: "Offen in € (brutto)",
                cell: (row) => formatMoney(row.open),
                csv: (row) => toEuros(row.open),
                total: formatMoney(open),
              },
            ]}
          />
        </>
      )}
    </QueryContent>
  )
}
