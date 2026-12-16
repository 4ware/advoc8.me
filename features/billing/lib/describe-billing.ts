import { asc, eq, or } from "drizzle-orm"
import {
  activityLabels,
  billingModelLabels,
  invoiceKindLabels,
} from "@/features/billing/types/billing"
import { positionLabels } from "@/features/team/types/team"
import type { Database } from "@/lib/db"
import { billingTerms, clientRate, invoice, invoicePayment, legalCase, timeEntry } from "@/lib/db/schema"
import { formatDuration } from "@/lib/format-duration"
import { formatMoney } from "@/lib/money"

const statusLabels = { draft: "Entwurf", issued: "Gestellt", cancelled: "Storniert" }

/** For a request for information. */
export async function describeBilling(db: Database, clientId: string) {
  const [rates, terms, times, invoices, payments] = await Promise.all([
    db.select().from(clientRate).where(eq(clientRate.clientId, clientId)),
    db
      .select({ terms: billingTerms, reference: legalCase.reference })
      .from(billingTerms)
      .innerJoin(legalCase, eq(legalCase.id, billingTerms.caseId))
      .where(eq(legalCase.clientId, clientId))
      .orderBy(asc(legalCase.reference)),
    db
      .select({ entry: timeEntry, reference: legalCase.reference })
      .from(timeEntry)
      .leftJoin(legalCase, eq(legalCase.id, timeEntry.caseId))
      .where(or(eq(legalCase.clientId, clientId), eq(timeEntry.clientId, clientId)))
      .orderBy(asc(timeEntry.performedOn)),
    db
      .select({ invoice, reference: legalCase.reference })
      .from(invoice)
      .innerJoin(legalCase, eq(legalCase.id, invoice.caseId))
      .where(eq(invoice.clientId, clientId))
      .orderBy(asc(invoice.createdAt)),
    db
      .select({ payment: invoicePayment, number: invoice.number })
      .from(invoicePayment)
      .innerJoin(invoice, eq(invoice.id, invoicePayment.invoiceId))
      .where(eq(invoice.clientId, clientId))
      .orderBy(asc(invoicePayment.paidOn)),
  ])
  return {
    Stundensätze: rates.map(({ position, hourlyRate }) => ({
      Tätig: positionLabels[position],
      Satz: formatMoney(hourlyRate),
    })),
    Vergütung: terms.map(({ terms: row, reference }) => ({
      Aktenzeichen: reference,
      Art: billingModelLabels[row.model],
      Gegenstandswert: row.disputeValue ? formatMoney(row.disputeValue) : null,
      Stundensatz: row.hourlyRate ? formatMoney(row.hourlyRate) : null,
      Pauschale: formatMoney(row.flatFee),
      "Vereinbart am": row.agreedOn,
      Absprachen: row.note,
    })),
    Zeiten: times.map(({ entry, reference }) => ({
      Aktenzeichen: reference,
      Datum: entry.performedOn,
      Tätigkeit: activityLabels[entry.activity],
      Beschreibung: entry.description,
      Dauer: formatDuration(entry.minutes),
      Abrechenbar: entry.billable,
      "Erfasst von": entry.userName,
    })),
    Rechnungen: invoices.map(({ invoice: row, reference }) => ({
      Aktenzeichen: reference,
      Nummer: row.number,
      Art: invoiceKindLabels[row.kind],
      Status: statusLabels[row.status],
      Datum: row.issuedOn,
      "Fällig am": row.dueOn,
      Betrag: row.snapshot ? formatMoney(row.snapshot.calculation.gross) : null,
      "Zu zahlen": row.snapshot ? formatMoney(row.due) : null,
    })),
    Zahlungen: payments.map(({ payment, number }) => ({
      Rechnung: number,
      Datum: payment.paidOn,
      Betrag: formatMoney(payment.amount),
      Notiz: payment.note,
      Storniert: payment.reversedAt !== null,
    })),
  }
}
