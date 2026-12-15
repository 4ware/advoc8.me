import type { InvoiceCalculation } from "@/features/billing/types/billing"
import { formatDate } from "@/lib/format-date"
import { formatMoney } from "@/lib/money"

export type TotalRow = { label: string; amount: number; isStrong: boolean }

/** The rows below an invoice, the same on screen and on paper. */
export function describeTotals({
  taxableNet,
  untaxedNet,
  vatRate,
  vat,
  gross,
  deductions,
  due,
}: InvoiceCalculation): TotalRow[] {
  const rows: TotalRow[] = []
  const add = (label: string, amount: number, isStrong = false) =>
    rows.push({ label, amount, isStrong })
  if (vatRate) {
    add("Nettobetrag", taxableNet)
    add(`${vatRate} % Umsatzsteuer`, vat)
    if (untaxedNet) add("Beträge ohne Umsatzsteuer", untaxedNet)
  }
  if (!deductions.length) {
    add("Gesamtbetrag", gross, true)
    return rows
  }
  add("Zwischensumme", gross, true)
  for (const deduction of deductions) {
    const tax = deduction.vat ? `, darin ${formatMoney(Math.abs(deduction.vat))} USt.` : ""
    add(
      `Vorschuss ${deduction.number} vom ${formatDate(deduction.issuedOn)}${tax}`,
      -deduction.gross
    )
  }
  add(due < 0 && gross >= 0 ? "Guthaben" : "Restbetrag", Math.abs(due) * (gross < 0 ? -1 : 1), true)
  return rows
}

