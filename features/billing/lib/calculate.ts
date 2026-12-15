import { findFrameFee, findValueFee, getValueFee } from "@/features/billing/lib/fee-schedule"
import type {
  Deduction,
  InvoiceCalculation,
  InvoiceItem,
  InvoiceLine,
  TimeLine,
} from "@/features/billing/types/billing"
import { formatMoney } from "@/lib/money"

/** `1,3` for 130. */
export const formatRate = (rate: number) =>
  (rate / 100).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 2 })

const absenceFees = {
  short: { amount: 30_00, detail: "bis 4 Stunden" },
  medium: { amount: 50_00, detail: "mehr als 4 bis 8 Stunden" },
  long: { amount: 80_00, detail: "mehr als 8 Stunden" },
}

const withNote = (label: string, note: string) => (note ? `${label} (${note})` : label)
const byValue = (rate: number, value: number) =>
  `${formatRate(rate)} aus ${formatMoney(value)} Gegenstandswert`

/** Nr. 7002: 20 % of the fees, 20 € at most. */
const getPostalFee = (fees: number) => Math.min(Math.round(fees / 5), 20_00)

function toLine(item: InvoiceItem, feesAbove: number): InvoiceLine {
  switch (item.type) {
    case "value-fee":
      return {
        vv: item.vv,
        label: withNote(findValueFee(item.vv)?.label ?? "Gebühr", item.note),
        detail: byValue(item.rate, item.value),
        amount: getValueFee(item.value, item.rate),
        taxable: true,
      }
    case "frame-fee":
      return {
        vv: item.vv,
        label: withNote(findFrameFee(item.vv)?.label ?? "Gebühr", item.note),
        detail: "Rahmengebühr nach § 14 RVG",
        amount: item.amount,
        taxable: true,
      }
    case "credit":
      return {
        vv: "Vorb. 3 Abs. 4",
        label: withNote("Anrechnung der Geschäftsgebühr", item.note),
        detail: byValue(item.rate, item.value),
        amount: -getValueFee(item.value, item.rate),
        taxable: true,
      }
    case "postal":
      return {
        vv: "7002",
        label: "Pauschale für Post und Telekommunikation",
        detail: "20 % der Gebühren, höchstens 20,00 €",
        amount: getPostalFee(feesAbove),
        taxable: true,
      }
    case "copies":
      return {
        vv: "7000",
        label: "Kopien und Ausdrucke",
        detail: `${item.pages} ${item.pages === 1 ? "Seite" : "Seiten"}, 0,50 € je Seite, ab der 51. Seite 0,15 €`,
        amount: Math.min(item.pages, 50) * 50 + Math.max(item.pages - 50, 0) * 15,
        taxable: true,
      }
    case "distance":
      return {
        vv: "7003",
        label: "Fahrtkosten mit dem eigenen Kraftfahrzeug",
        detail: `${item.km} km zu je 0,42 €`,
        amount: item.km * 42,
        taxable: true,
      }
    case "absence":
      return {
        vv: "7005",
        label: "Tage- und Abwesenheitsgeld",
        ...absenceFees[item.duration],
        taxable: true,
      }
    case "custom":
      return { vv: "", label: item.label, detail: "", amount: item.amount, taxable: item.taxable }
  }
}

/** The lines of an invoice; the postal charge depends on the fees above it. */
export function toLines(items: InvoiceItem[]) {
  let fees = 0
  return items.map((item) => {
    const line = toLine(item, fees)
    if (item.type === "value-fee" || item.type === "frame-fee") fees += line.amount
    // The next matter on the same invoice gets its own charge.
    if (item.type === "postal") fees = 0
    return line
  })
}

/** Minutes with each started interval counted in full. */
export const roundUp = (minutes: number, increment: number) =>
  Math.ceil(minutes / increment) * increment

export const getTimeAmount = (minutes: number, hourlyRate: number) =>
  Math.round((minutes * hourlyRate) / 60)

const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0)

/** Everything an invoice adds up to. Used by the server and for the preview. */
export function calculateInvoice({
  items,
  times,
  vatRate,
  deductions,
}: {
  items: InvoiceItem[]
  times: TimeLine[]
  vatRate: number
  deductions: Deduction[]
}): InvoiceCalculation {
  const lines = toLines(items)
  const taxableNet = sum([
    ...lines.filter(({ taxable }) => taxable).map(({ amount }) => amount),
    ...times.map(({ amount }) => amount),
  ])
  const untaxedNet = sum(lines.filter(({ taxable }) => !taxable).map(({ amount }) => amount))
  const vat = Math.round((taxableNet * vatRate) / 100)
  const gross = taxableNet + untaxedNet + vat
  return {
    lines,
    times,
    vatRate,
    taxableNet,
    untaxedNet,
    vat,
    gross,
    deductions,
    due: gross - sum(deductions.map((deduction) => deduction.gross)),
  }
}

/** Splits what was received on an advance invoice like the invoice itself. */
export function splitReceived(received: number, invoice: { vat: number; gross: number }) {
  const vat = invoice.gross ? Math.round((received * invoice.vat) / invoice.gross) : 0
  return { net: received - vat, vat, gross: received }
}
