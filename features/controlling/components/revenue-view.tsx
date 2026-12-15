"use client"

import { Panel } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { BarList, type Bar } from "@/features/controlling/components/bar-list"
import { ColumnChart } from "@/features/controlling/components/column-chart"
import { FigureTable } from "@/features/controlling/components/figure-table"
import { Figures, Note } from "@/features/controlling/components/figures"
import { QueryContent } from "@/features/controlling/components/query-panel"
import { useRevenue } from "@/features/controlling/hooks/use-controlling"
import {
  describeChange,
  formatBucket,
  formatShortBucket,
} from "@/features/controlling/lib/describe"
import { toEuros } from "@/features/controlling/lib/to-csv-value"
import type { Range, Revenue, Share } from "@/features/controlling/types/controlling"
import { formatMoney } from "@/lib/money"

const formatTick = (cents: number) => `${(cents / 100).toLocaleString("de-DE")} €`
const toBars = (shares: Share[], getHref?: (key: string) => string): Bar[] =>
  shares.map(({ key, label, fees }) => ({
    key,
    label: getHref ? <TextLink href={getHref(key)}>{label}</TextLink> : label,
    value: fees,
    text: formatMoney(fees),
  }))

function Development({ revenue, part, title }: { revenue: Revenue; part: "fees" | "received"; title: string }) {
  return (
    <Panel title={title}>
      <ColumnChart
        label={title}
        columns={revenue.buckets.map((bucket) => ({
          key: bucket.key,
          label: formatBucket(bucket.key),
          shortLabel: formatShortBucket(bucket.key),
          value: bucket[part],
        }))}
        format={formatMoney}
        formatTick={formatTick}
      />
    </Panel>
  )
}

export function RevenueView({ range }: { range: Range }) {
  const query = useRevenue(range)
  const empty = "In diesem Zeitraum gibt es keine Zwischen- oder Schlussrechnungen."
  return (
    <QueryContent query={query}>
      {(revenue) => (
        <>
          <Figures
            label="Umsatz"
            figures={[
              {
                label: "Honorarumsatz (netto)",
                value: formatMoney(revenue.fees),
                note: describeChange(revenue.fees, revenue.previousFees),
              },
              {
                label: "Zahlungseingänge (brutto)",
                value: formatMoney(revenue.received),
                note: "Abzüglich Erstattungen",
              },
              {
                label: "Offene Vorschüsse (netto)",
                value: formatMoney(revenue.advances),
                note: "Stand heute, noch in keiner Schlussrechnung",
              },
            ]}
          />
          <div className="grid gap-5 *:min-w-0 xl:grid-cols-2">
            <Development revenue={revenue} part="fees" title="Honorarumsatz (netto)" />
            <Development revenue={revenue} part="received" title="Zahlungseingänge (brutto)" />
          </div>
          <Note>
            Umsatz sind Zwischen- und Schlussrechnungen nach Rechnungsdatum, ohne durchlaufende Posten
            wie Gerichtskosten. Vorschüsse zählen erst mit der Schlussrechnung. Stornos sind an ihrem
            Datum abgezogen.
          </Note>
          <div className="grid items-start gap-5 *:min-w-0 xl:grid-cols-3">
            <Panel title="Nach Mandant">
              <BarList
                label="Umsatz nach Mandant"
                bars={toBars(revenue.byClient, (id) => `/clients/${id}`)}
                empty={empty}
              />
            </Panel>
            <Panel title="Nach Rechtsgebiet">
              <BarList
                label="Umsatz nach Rechtsgebiet"
                bars={toBars(revenue.byArea)}
                empty={empty}
                limit={20}
              />
            </Panel>
            <Panel title="Nach verantwortlicher Person">
              <BarList
                label="Umsatz nach verantwortlicher Person"
                bars={toBars(revenue.byResponsible)}
                empty={empty}
                limit={20}
              />
            </Panel>
          </div>
          <FigureTable
            title={revenue.unit === "month" ? "Umsatz je Monat" : "Umsatz je Jahr"}
            rows={revenue.buckets}
            getKey={({ key }) => key}
            fileName={`Umsatz ${range.from} bis ${range.to}`}
            empty={empty}
            columns={[
              {
                label: revenue.unit === "month" ? "Monat" : "Jahr",
                isText: true,
                cell: ({ key }) => formatBucket(key),
                csv: ({ key }) => key,
                total: "Gesamt",
              },
              {
                label: "Honorar netto",
                csvLabel: "Honorar netto in €",
                cell: ({ fees }) => formatMoney(fees),
                csv: ({ fees }) => toEuros(fees),
                total: formatMoney(revenue.fees),
              },
              {
                label: "Eingänge brutto",
                csvLabel: "Eingänge brutto in €",
                cell: ({ received }) => formatMoney(received),
                csv: ({ received }) => toEuros(received),
                total: formatMoney(revenue.received),
              },
            ]}
          />
          <FigureTable
            title="Umsatz je Mandant"
            rows={revenue.byClient}
            getKey={({ key }) => key}
            fileName={`Umsatz je Mandant ${range.from} bis ${range.to}`}
            empty={empty}
            columns={[
              {
                label: "Mandant",
                isText: true,
                cell: ({ key, label }) => <TextLink href={`/clients/${key}`}>{label}</TextLink>,
                csv: ({ label }) => label,
                total: "Gesamt",
              },
              {
                label: "Honorar netto",
                csvLabel: "Honorar netto in €",
                cell: ({ fees }) => formatMoney(fees),
                csv: ({ fees }) => toEuros(fees),
                total: formatMoney(revenue.fees),
              },
            ]}
          />
        </>
      )}
    </QueryContent>
  )
}
