import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer"
import "@/features/documents/lib/pdf-font"
import { activityLabels } from "@/features/billing/types/billing"
import { legalAreaLabels } from "@/features/cases/types/case"
import {
  daysOrDash,
  describeChange,
  formatBucket,
  formatHours,
  formatRange,
  moneyOrDash,
  percentOrDash,
} from "@/features/controlling/lib/describe"
import {
  addUp,
  getBillableShare,
  getFeesPerHour,
  getResult,
  getUtilization,
} from "@/features/controlling/lib/figures"
import {
  ageGroupLabels,
  type CaseFigures,
  type Person,
  type Range,
  type Receivables,
  type Revenue,
  type Statistics,
} from "@/features/controlling/types/controlling"
import { positionLabels } from "@/features/team/types/team"
import { formatDate } from "@/lib/format-date"
import { formatMoney } from "@/lib/money"

export type Report = {
  organizationName: string
  range: Range
  today: string
  revenue: Revenue
  people: Person[]
  receivables: Receivables
  cases: CaseFigures[]
  unassignedMinutes: number
  statistics: Statistics
}
/** More would be a list, not a report; the CSV files have them all. */
export const REPORT_ROWS = 40

const styles = StyleSheet.create({
  page: {
    fontFamily: "Noto Serif",
    fontSize: 9,
    lineHeight: 1.4,
    paddingTop: 48,
    paddingBottom: 64,
    paddingHorizontal: 48,
  },
  title: { fontSize: 17, fontWeight: 700, lineHeight: 1.3, marginBottom: 4 },
  muted: { color: "#444444" },
  heading: { fontSize: 12, fontWeight: 700, marginTop: 20, marginBottom: 4 },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#bbbbbb",
    paddingVertical: 3,
  },
  head: { borderBottomWidth: 1, borderBottomColor: "#000000", fontWeight: 700, marginTop: 8 },
  text: { flex: 1, paddingRight: 8 },
  number: { width: 78, textAlign: "right" },
  narrow: { width: 60, textAlign: "right", fontSize: 8 },
  note: { marginTop: 4, color: "#444444", fontSize: 8 },
  // From the top: text set while rendering vanishes when placed from the bottom.
  footer: {
    position: "absolute",
    top: 800,
    left: 48,
    right: 48,
    fontSize: 8,
    textAlign: "center",
  },
})

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <Text style={styles.heading} minPresenceAhead={60}>
        {title}
      </Text>
      {children}
    </>
  )
}

/** The first column takes the space the numbers leave. */
function Table({ head, rows }: { head: string[]; rows: Array<{ key: string; cells: string[] }> }) {
  const cells = (texts: string[]) =>
    texts.map((text, index) => (
      <Text key={index} style={!index ? styles.text : texts.length > 5 ? styles.narrow : styles.number}>
        {text}
      </Text>
    ))
  return (
    <View>
      <View style={[styles.row, styles.head]} minPresenceAhead={30}>
        {cells(head)}
      </View>
      {rows.map((row) => (
        <View key={row.key} style={styles.row} wrap={false}>
          {cells(row.cells)}
        </View>
      ))}
    </View>
  )
}

const Cut = ({ total }: { total: number }) =>
  total > REPORT_ROWS ? (
    <Text style={styles.note}>
      Die ersten {REPORT_ROWS} von {total}. Die vollständige Liste gibt es im Controlling als CSV.
    </Text>
  ) : null

export async function renderReport(report: Report) {
  const { organizationName, range, today, revenue, people, receivables, statistics } = report
  const cases = [...report.cases].sort((a, b) => b.fees - a.fees || b.minutes - a.minutes)
  const total = addUp(cases)
  const toShareRows = (shares: Revenue["byArea"]) =>
    shares.map(({ key, label, fees }) => ({ key, cells: [label, formatMoney(fees)] }))
  const toCaseCells = (name: string, row: typeof total) => [
    name,
    formatHours(row.minutes),
    formatMoney(row.fees),
    moneyOrDash(getFeesPerHour(row)),
    moneyOrDash(row.cost),
    moneyOrDash(getResult(row)),
  ]
  return new Uint8Array(
    await renderToBuffer(
      <Document title="Controlling-Bericht" author={organizationName} language="de">
        <Page size="A4" style={styles.page}>
          <Text style={styles.title}>Controlling-Bericht</Text>
          <Text style={styles.muted}>{organizationName}</Text>
          <Text style={styles.muted}>
            {formatRange(range)}, erstellt am {formatDate(today)}
          </Text>

          <Section title="Umsatz">
            <Table
              head={["", "Betrag"]}
              rows={[
                { key: "fees", cells: ["Honorarumsatz (netto)", formatMoney(revenue.fees)] },
                { key: "in", cells: ["Zahlungseingänge (brutto)", formatMoney(revenue.received)] },
                {
                  key: "advances",
                  cells: ["Noch nicht verrechnete Vorschüsse (netto, heute)", formatMoney(revenue.advances)],
                },
              ]}
            />
            {revenue.previousFees === null ? null : (
              <Text style={styles.note}>{describeChange(revenue.fees, revenue.previousFees)}.</Text>
            )}
            <Text style={styles.note}>
              Zwischen- und Schlussrechnungen nach Rechnungsdatum, ohne Vorschüsse und durchlaufende
              Posten. Stornos sind abgezogen.
            </Text>
            <Table
              head={[revenue.unit === "month" ? "Monat" : "Jahr", "Honorar netto", "Eingänge brutto"]}
              rows={revenue.buckets.map((row) => ({
                key: row.key,
                cells: [formatBucket(row.key), formatMoney(row.fees), formatMoney(row.received)],
              }))}
            />
            {revenue.byArea.length ? (
              <>
                <Table head={["Rechtsgebiet", "Honorar netto"]} rows={toShareRows(revenue.byArea)} />
                <Table
                  head={["Verantwortlich für die Akte", "Honorar netto"]}
                  rows={toShareRows(revenue.byResponsible)}
                />
              </>
            ) : null}
          </Section>

          <Section title="Auslastung">
            <Table
              head={["Person", "Sollzeit", "Erfasst", "Auslastung", "Abrechenbar"]}
              rows={people.map((person, index) => ({
                key: String(index),
                cells: [
                  `${person.name}, ${person.position ? positionLabels[person.position] : "nicht mehr im Team"}`,
                  person.targetMinutes === null ? "–" : formatHours(person.targetMinutes),
                  formatHours(person.minutes),
                  percentOrDash(getUtilization(person)),
                  percentOrDash(getBillableShare(person)),
                ],
              }))}
            />
            <Text style={styles.note}>
              Sollzeit bis heute ohne bundesweite Feiertage. Urlaub und Krankheit sind nicht abgezogen.
            </Text>
          </Section>

          <Section title={`Offene Rechnungen am ${formatDate(today)}`}>
            <Table
              head={["Fälligkeit", "Rechnungen", "Offen"]}
              rows={[
                ...receivables.byAge.map(({ group, count, open }) => ({
                  key: group,
                  cells: [ageGroupLabels[group], String(count), formatMoney(open)],
                })),
                {
                  key: "total",
                  cells: [
                    "Gesamt",
                    String(receivables.invoices.length),
                    formatMoney(receivables.open),
                  ],
                },
              ]}
            />
            {receivables.invoices.length ? (
              <Table
                head={["Rechnung", "Fällig am", "Offen"]}
                rows={receivables.invoices.slice(0, REPORT_ROWS).map((row) => ({
                  key: row.id,
                  cells: [
                    `${row.number} · ${row.clientName}`,
                    formatDate(row.dueOn),
                    formatMoney(row.open),
                  ],
                }))}
              />
            ) : null}
            <Cut total={receivables.invoices.length} />
          </Section>

          <Section title="Zeitaufwand und Rentabilität der Akten">
            <Table
              head={["Akte", "Zeit", "Honorar", "je Stunde", "Kosten", "Ergebnis"]}
              rows={[
                ...cases.slice(0, REPORT_ROWS).map((row) => ({
                  key: row.caseId,
                  cells: toCaseCells(`${row.reference} ${row.title}`, row),
                })),
                { key: "total", cells: toCaseCells(`Alle ${cases.length} Akten`, total) },
              ]}
            />
            <Cut total={cases.length} />
            <Text style={styles.note}>
              Kosten sind die erfassten Stunden zu den heute hinterlegten internen Kostensätzen. Ein
              Strich bedeutet, dass ein Kostensatz fehlt.
              {report.unassignedMinutes
                ? ` Nicht enthalten sind ${formatHours(report.unassignedMinutes)}, die ohne Akte erfasst sind.`
                : ""}
            </Text>
          </Section>

          <Section title="Statistik">
            <Table
              head={["", "Wert"]}
              rows={[
                { key: "clients", cells: ["Neue Mandanten", String(statistics.newClients)] },
                { key: "opened", cells: ["Neue Akten", String(statistics.openedCases)] },
                { key: "closed", cells: ["Abgeschlossene Akten", String(statistics.closedCases)] },
                { key: "open", cells: ["Laufende Akten (heute)", String(statistics.openCases)] },
                {
                  key: "days",
                  cells: ["Mittlere Dauer abgeschlossener Akten", daysOrDash(statistics.averageCaseDays)],
                },
                {
                  key: "payment",
                  cells: ["Mittlere Zeit bis zur Zahlung", daysOrDash(statistics.averagePaymentDays)],
                },
              ]}
            />
            {statistics.byArea.length ? (
              <Table
                head={["Rechtsgebiet", "Neue Akten"]}
                rows={statistics.byArea.map(({ area, opened }) => ({
                  key: area,
                  cells: [legalAreaLabels[area], String(opened)],
                }))}
              />
            ) : null}
            {statistics.byActivity.length ? (
              <Table
                head={["Tätigkeit", "Zeit"]}
                rows={statistics.byActivity.map(({ activity, minutes }) => ({
                  key: activity,
                  cells: [activityLabels[activity], formatHours(minutes)],
                }))}
              />
            ) : null}
          </Section>
          <Text
            fixed
            style={styles.footer}
            render={({ pageNumber, totalPages }) => `Vertraulich · Seite ${pageNumber} von ${totalPages}`}
          />
        </Page>
      </Document>
    )
  )
}
