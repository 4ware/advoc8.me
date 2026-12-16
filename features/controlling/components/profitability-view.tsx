"use client"

import * as React from "react"
import { TextLink } from "@/components/text-link"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { FigureTable, type TableColumn } from "@/features/controlling/components/figure-table"
import { Figures, Note, UnassignedNote } from "@/features/controlling/components/figures"
import { QueryContent } from "@/features/controlling/components/query-panel"
import { useCaseFigures } from "@/features/controlling/hooks/use-controlling"
import { formatHours, moneyOrDash } from "@/features/controlling/lib/describe"
import {
  addUp,
  getFeesPerHour,
  getResult,
  groupByClient,
} from "@/features/controlling/lib/figures"
import { toEuros, toHours } from "@/features/controlling/lib/to-csv-value"
import { getViewHref } from "@/features/controlling/lib/view"
import type { Range } from "@/features/controlling/types/controlling"
import { formatMoney } from "@/lib/money"

type Sums = ReturnType<typeof addUp>

/** The worst first; what can't be calculated comes last. */
const byResult = (a: Sums, b: Sums) =>
  (getResult(a) ?? Infinity) - (getResult(b) ?? Infinity) || b.minutes - a.minutes || 0

const getColumns = (total: Sums): TableColumn<Sums>[] => [
  {
    label: "Honorar netto",
    csvLabel: "Honorar netto in €",
    cell: ({ fees }) => formatMoney(fees),
    csv: ({ fees }) => toEuros(fees),
    total: formatMoney(total.fees),
  },
  {
    label: "Zeit",
    csvLabel: "Zeit in Stunden",
    cell: ({ minutes }) => formatHours(minutes),
    csv: ({ minutes }) => toHours(minutes),
    total: formatHours(total.minutes),
  },
  {
    label: "Honorar je Std.",
    csvLabel: "Honorar je Stunde in €",
    cell: (row) => moneyOrDash(getFeesPerHour(row)),
    csv: (row) => toEuros(getFeesPerHour(row)),
    total: moneyOrDash(getFeesPerHour(total)),
  },
  {
    label: "Kosten",
    csvLabel: "Kosten in €",
    cell: ({ cost }) => moneyOrDash(cost),
    csv: ({ cost }) => toEuros(cost),
    total: moneyOrDash(total.cost),
  },
  {
    label: "Ergebnis",
    csvLabel: "Ergebnis in €",
    cell: (row) => moneyOrDash(getResult(row)),
    csv: (row) => toEuros(getResult(row)),
    total: moneyOrDash(getResult(total)),
  },
  {
    label: "Noch abzurechnen",
    csvLabel: "Noch abzurechnen in € (netto)",
    cell: ({ unbilled }) => formatMoney(unbilled),
    csv: ({ unbilled }) => toEuros(unbilled),
    total: formatMoney(total.unbilled),
  },
  {
    label: "Vorschüsse",
    csvLabel: "Offene Vorschüsse in € (netto)",
    cell: ({ advances }) => formatMoney(advances),
    csv: ({ advances }) => toEuros(advances),
    total: formatMoney(total.advances),
  },
]

export function ProfitabilityView({ range }: { range: Range }) {
  const query = useCaseFigures(range)
  const [isByCase, setIsByCase] = React.useState(false)
  const grouping = (
    <NativeSelect
      aria-label="Gliederung"
      value={isByCase ? "case" : "client"}
      onChange={(event) => setIsByCase(event.target.value === "case")}
    >
      <NativeSelectOption value="client">Nach Mandant</NativeSelectOption>
      <NativeSelectOption value="case">Nach Akte</NativeSelectOption>
    </NativeSelect>
  )
  const empty = "In diesem Zeitraum gibt es weder Zeiten noch Rechnungen."
  return (
    <QueryContent query={query}>
      {({ cases, unassignedMinutes }) => {
        const total = addUp(cases)
        const columns = getColumns(total)
        return (
          <>
            <Figures
              label="Rentabilität"
              figures={[
                { label: "Honorar (netto)", value: formatMoney(total.fees) },
                { label: "Honorar je Stunde", value: moneyOrDash(getFeesPerHour(total)) },
                { label: "Kosten", value: moneyOrDash(total.cost) },
                { label: "Ergebnis", value: moneyOrDash(getResult(total)) },
              ]}
            />
            <UnassignedNote minutes={unassignedMinutes} />
            {total.cost === null ? (
              <Note>
                Kosten und Ergebnis fehlen dort, wo für jemanden noch keine internen Kosten hinterlegt
                sind. Sie ergänzen sie unter{" "}
                <TextLink
                  href={getViewHref({ tab: "utilization", period: "custom", range })}
                >
                  Auslastung
                </TextLink>
                .
              </Note>
            ) : null}
            {isByCase ? (
              <FigureTable
                key="case"
                title="Rentabilität je Akte"
                action={grouping}
                rows={[...cases].sort(byResult)}
                getKey={({ caseId }) => caseId}
                fileName={`Rentabilität je Akte ${range.from} bis ${range.to}`}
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
                  ...columns,
                ]}
              />
            ) : (
              <FigureTable
                key="client"
                title="Rentabilität je Mandant"
                action={grouping}
                rows={groupByClient(cases).sort(byResult)}
                getKey={({ clientId }) => clientId}
                fileName={`Rentabilität je Mandant ${range.from} bis ${range.to}`}
                empty={empty}
                columns={[
                  {
                    label: "Mandant",
                    isText: true,
                    cell: ({ clientId, clientName, caseCount }) => (
                      <>
                        <TextLink href={`/clients/${clientId}`}>{clientName}</TextLink>
                        <span className="block text-muted-foreground">
                          {caseCount} {caseCount === 1 ? "Akte" : "Akten"}
                        </span>
                      </>
                    ),
                    csv: ({ clientName }) => clientName,
                    total: "Gesamt",
                  },
                  ...columns,
                ]}
              />
            )}
            <Note>
              Verglichen werden Rechnungen und Zeiten, die im gewählten Zeitraum liegen. Laufende
              Mandate sehen dadurch oft schlechter aus, als sie sind; für das ganze Mandat wählen Sie
              „Gesamter Zeitraum“. Noch abzurechnende Zeiten und Vorschüsse sind Stand heute und nicht
              im Ergebnis enthalten. Kosten rechnen mit den heute hinterlegten Sätzen.
            </Note>
          </>
        )
      }}
    </QueryContent>
  )
}
