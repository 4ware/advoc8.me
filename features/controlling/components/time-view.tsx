"use client"

import { Panel } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { BarList } from "@/features/controlling/components/bar-list"
import { FigureTable } from "@/features/controlling/components/figure-table"
import { Figures, UnassignedNote } from "@/features/controlling/components/figures"
import { QueryContent } from "@/features/controlling/components/query-panel"
import { useCaseFigures } from "@/features/controlling/hooks/use-controlling"
import { formatHours, percentOrDash } from "@/features/controlling/lib/describe"
import { addUp, getBillableShare } from "@/features/controlling/lib/figures"
import { toEuros, toHours } from "@/features/controlling/lib/to-csv-value"
import type { Range } from "@/features/controlling/types/controlling"
import { formatMoney } from "@/lib/money"

export function TimeView({ range }: { range: Range }) {
  const query = useCaseFigures(range)
  const empty = "In diesem Zeitraum sind keine Zeiten erfasst."
  return (
    <QueryContent query={query}>
      {({ cases, unassignedMinutes }) => {
        const rows = cases
          .filter(({ minutes, unbilled }) => minutes || unbilled)
          .sort((a, b) => b.minutes - a.minutes)
        const worked = rows.filter(({ minutes }) => minutes)
        const total = addUp(rows)
        return (
          <>
            <Figures
              label="Zeitaufwand"
              figures={[
                {
                  label: "Erfasste Zeit",
                  value: formatHours(total.minutes),
                  note: `${worked.length} ${worked.length === 1 ? "Akte" : "Akten"}`,
                },
                {
                  label: "Im Schnitt je Akte",
                  value: worked.length ? formatHours(total.minutes / worked.length) : "–",
                },
                {
                  label: "Abrechenbar",
                  value: percentOrDash(getBillableShare(total)),
                  note: formatHours(total.billableMinutes),
                },
                {
                  label: "Noch abzurechnen (netto)",
                  value: formatMoney(total.unbilled),
                  note: "Stand heute, nur Akten nach Stundensatz",
                },
              ]}
            />
            <UnassignedNote minutes={unassignedMinutes} />
            <Panel title="Akten mit dem größten Aufwand">
              <BarList
                label="Akten mit dem größten Aufwand"
                bars={worked.map(({ caseId, reference, title, minutes }) => ({
                  key: caseId,
                  label: (
                    <>
                      <span className="text-muted-foreground">{reference}</span>{" "}
                      <TextLink href={`/cases/${caseId}?tab=billing`}>{title}</TextLink>
                    </>
                  ),
                  value: minutes,
                  text: formatHours(minutes),
                }))}
                empty={empty}
              />
            </Panel>
            <FigureTable
              title="Zeitaufwand je Akte"
              rows={rows}
              getKey={({ caseId }) => caseId}
              fileName={`Zeitaufwand ${range.from} bis ${range.to}`}
              empty={empty}
              columns={[
                {
                  label: "Akte",
                  isText: true,
                  cell: ({ caseId, reference, title }) => (
                    <>
                      <span className="text-muted-foreground">{reference}</span>{" "}
                      <TextLink href={`/cases/${caseId}?tab=billing`}>{title}</TextLink>
                    </>
                  ),
                  csv: ({ reference, title }) => `${reference} ${title}`,
                  total: "Gesamt",
                },
                {
                  label: "Mandant",
                  isText: true,
                  cell: ({ clientName }) => clientName,
                  csv: ({ clientName }) => clientName,
                },
                {
                  label: "Erfasst",
                  csvLabel: "Erfasst in Stunden",
                  cell: ({ minutes }) => formatHours(minutes),
                  csv: ({ minutes }) => toHours(minutes),
                  total: formatHours(total.minutes),
                },
                {
                  label: "Abrechenbar",
                  csvLabel: "Abrechenbar in Stunden",
                  cell: ({ billableMinutes }) => formatHours(billableMinutes),
                  csv: ({ billableMinutes }) => toHours(billableMinutes),
                  total: formatHours(total.billableMinutes),
                },
                {
                  label: "Noch abzurechnen",
                  csvLabel: "Noch abzurechnen in € (netto)",
                  cell: ({ unbilled }) => formatMoney(unbilled),
                  csv: ({ unbilled }) => toEuros(unbilled),
                  total: formatMoney(total.unbilled),
                },
              ]}
            />
          </>
        )
      }}
    </QueryContent>
  )
}
