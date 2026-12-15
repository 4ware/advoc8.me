import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer"
import "@/features/documents/lib/pdf-font"
import type { InvoiceSnapshot } from "@/features/billing/lib/billing-schema"
import { describeTotals } from "@/features/billing/lib/describe-totals"
import {
  activityLabels,
  invoiceKindLabels,
  type InvoiceKind,
} from "@/features/billing/types/billing"
import { formatDate } from "@/lib/format-date"
import { formatDuration } from "@/lib/format-duration"
import { formatMoney } from "@/lib/money"

export type PrintedInvoice = {
  kind: InvoiceKind
  number: string
  issuedOn: string
  /** Empty on cancellations. */
  dueOn: string
  serviceFrom: string
  serviceTo: string
  introduction: string
  snapshot: InvoiceSnapshot
}

const styles = StyleSheet.create({
  page: {
    fontFamily: "Noto Serif",
    fontSize: 10,
    lineHeight: 1.4,
    paddingTop: 56,
    paddingBottom: 84,
    paddingLeft: 70,
    paddingRight: 57,
  },
  senderName: { fontSize: 13, fontWeight: 700, textAlign: "right" },
  right: { textAlign: "right" },
  top: { flexDirection: "row", justifyContent: "space-between", marginTop: 36 },
  recipient: { width: "55%" },
  returnAddress: { fontSize: 7, marginBottom: 6 },
  facts: { width: "42%" },
  fact: { flexDirection: "row", justifyContent: "space-between" },
  title: { fontSize: 15, fontWeight: 700, marginTop: 32, marginBottom: 8 },
  bold: { fontWeight: 700 },
  paragraph: { marginTop: 8 },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#bbbbbb",
    paddingVertical: 4,
  },
  head: { borderBottomWidth: 1, borderBottomColor: "#000000", fontWeight: 700, marginTop: 14 },
  vv: { width: 78 },
  text: { flex: 1, paddingRight: 8 },
  small: { fontSize: 8.5, color: "#444444" },
  amount: { width: 84, textAlign: "right" },
  day: { width: 60 },
  duration: { width: 58, textAlign: "right" },
  totals: { marginTop: 10, marginLeft: "32%" },
  total: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 1.5 },
  due: { borderTopWidth: 1, borderTopColor: "#000000", marginTop: 4, paddingTop: 5, fontSize: 11.5 },
  footer: {
    position: "absolute",
    // From the top: text set while rendering vanishes when placed from the bottom.
    top: 780,
    left: 70,
    right: 57,
    borderTopWidth: 0.5,
    borderTopColor: "#bbbbbb",
    paddingTop: 5,
    fontSize: 7.5,
    textAlign: "center",
  },
})

const formatIban = (iban: string) => iban.replace(/(.{4})(?=.)/g, "$1 ")

const Fact = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.fact}>
    <Text>{label}</Text>
    <Text>{value}</Text>
  </View>
)

function getClosing({ kind, number, dueOn, snapshot: { calculation, sender } }: PrintedInvoice) {
  if (kind === "cancellation") return "Mit dieser Rechnung ist die oben genannte Rechnung aufgehoben."
  if (calculation.due < 0) {
    return `Ihr Guthaben von ${formatMoney(-calculation.due)} erstatten wir Ihnen. Bitte nennen Sie uns dafür Ihre Bankverbindung.`
  }
  if (calculation.due === 0) return "Der Betrag ist durch Ihre Vorschüsse vollständig ausgeglichen."
  const bank = sender.bankName ? ` (${sender.bankName})` : ""
  return `Bitte überweisen Sie ${formatMoney(calculation.due)} bis zum ${formatDate(dueOn)} auf das Konto ${formatIban(sender.iban)}${bank}, Kontoinhaber ${sender.accountHolder || sender.name}, mit dem Verwendungszweck ${number}.`
}

/** An invoice with everything § 10 RVG and § 14 UStG ask for. */
export async function renderInvoice(invoice: PrintedInvoice) {
  const { kind, number, snapshot } = invoice
  const { sender, recipient, calculation, cancels } = snapshot
  const title = `${invoiceKindLabels[kind]} ${number}`
  const period =
    invoice.serviceFrom && invoice.serviceTo
      ? invoice.serviceFrom === invoice.serviceTo
        ? formatDate(invoice.serviceFrom)
        : `${formatDate(invoice.serviceFrom)} bis ${formatDate(invoice.serviceTo)}`
      : ""
  const senderLine = `${sender.name}, ${sender.street}, ${sender.postalCode} ${sender.city}`
  const buffer = await renderToBuffer(
    <Document title={title} author={sender.name} language="de">
      <Page size="A4" style={styles.page}>
        <Text style={styles.senderName}>{sender.name}</Text>
        <Text style={styles.right}>
          {sender.street}, {sender.postalCode} {sender.city}
        </Text>

        <View style={styles.top}>
          <View style={styles.recipient}>
            <Text style={styles.returnAddress}>{senderLine}</Text>
            <Text>{recipient.name}</Text>
            <Text>{recipient.street}</Text>
            <Text>
              {recipient.postalCode} {recipient.city}
            </Text>
            {recipient.country && recipient.country !== "Deutschland" ? (
              <Text>{recipient.country}</Text>
            ) : null}
          </View>
          <View style={styles.facts}>
            <Fact label="Rechnungsnummer" value={number} />
            <Fact label="Rechnungsdatum" value={formatDate(invoice.issuedOn)} />
            <Fact label="Aktenzeichen" value={snapshot.caseReference} />
            <Fact label="Steuernummer" value={sender.taxNumber} />
          </View>
        </View>

        <Text style={styles.title}>{title}</Text>
        <Text style={styles.bold}>{snapshot.caseTitle}</Text>
        {period ? <Text>Leistungszeitraum: {period}</Text> : null}
        {kind === "advance" ? (
          <Text>Vorschuss auf die voraussichtliche Vergütung (§ 9 RVG)</Text>
        ) : null}
        {cancels ? (
          <Text>
            Storno der Rechnung {cancels.number} vom {formatDate(cancels.issuedOn)}
          </Text>
        ) : null}
        {invoice.introduction ? (
          <Text style={styles.paragraph}>{invoice.introduction}</Text>
        ) : null}

        {calculation.lines.length ? (
          <View>
            <View style={[styles.row, styles.head]} minPresenceAhead={40}>
              <Text style={styles.vv}>Nr. VV RVG</Text>
              <Text style={styles.text}>Leistung</Text>
              <Text style={styles.amount}>Betrag</Text>
            </View>
            {calculation.lines.map(({ vv, label, detail, amount, taxable }, index) => (
              <View key={index} style={styles.row} wrap={false}>
                <Text style={styles.vv}>{vv}</Text>
                <View style={styles.text}>
                  <Text>{label}</Text>
                  {detail ? <Text style={styles.small}>{detail}</Text> : null}
                  {!taxable && !sender.isSmallBusiness ? (
                    <Text style={styles.small}>Durchlaufender Posten ohne Umsatzsteuer</Text>
                  ) : null}
                </View>
                <Text style={styles.amount}>{formatMoney(amount)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {calculation.times.length ? (
          <View>
            <View style={[styles.row, styles.head]} minPresenceAhead={40}>
              <Text style={styles.day}>Datum</Text>
              <Text style={styles.text}>Tätigkeit nach Zeitaufwand</Text>
              <Text style={styles.duration}>Dauer</Text>
              <Text style={styles.amount}>Betrag</Text>
            </View>
            {calculation.times.map((time) => (
              <View key={time.id} style={styles.row} wrap={false}>
                <Text style={styles.day}>{formatDate(time.performedOn)}</Text>
                <View style={styles.text}>
                  <Text>{time.description}</Text>
                  <Text style={styles.small}>
                    {activityLabels[time.activity]}, {time.userName},{" "}
                    {formatMoney(time.hourlyRate)} je Stunde
                  </Text>
                </View>
                <Text style={styles.duration}>{formatDuration(time.minutes)}</Text>
                <Text style={styles.amount}>{formatMoney(time.amount)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.totals} wrap={false}>
          {describeTotals(calculation).map(({ label, amount, isStrong }, index, all) => (
            <View
              key={label}
              style={[
                styles.total,
                isStrong ? styles.bold : {},
                index === all.length - 1 ? styles.due : {},
              ]}
            >
              <Text>{label}</Text>
              <Text>{formatMoney(amount)}</Text>
            </View>
          ))}
        </View>

        <View wrap={false}>
          {sender.isSmallBusiness ? (
            <Text style={styles.paragraph}>
              Steuerfrei für Kleinunternehmer nach § 19 UStG; es wird keine Umsatzsteuer berechnet.
            </Text>
          ) : null}
          <Text style={styles.paragraph}>{getClosing(invoice)}</Text>
          <Text style={styles.paragraph}>Mit freundlichen Grüßen</Text>
          <Text>{sender.name}</Text>
        </View>

        <View fixed style={styles.footer}>
          <Text>
            {senderLine} · Steuernummer {sender.taxNumber}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) => `${number} · Seite ${pageNumber} von ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  )
  return new Uint8Array(buffer)
}
