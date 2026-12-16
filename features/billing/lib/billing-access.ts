import { and, eq } from "drizzle-orm"
import { BillingError } from "@/features/billing/lib/billing-error"
import { defaultTerms, type Terms } from "@/features/billing/types/billing"
import { lockCase, logCase } from "@/features/cases/lib/case-access"
import type { CaseLogAction } from "@/features/cases/types/case"
import { logAction, type Staff, type Transaction } from "@/features/clients/lib/client-access"
import type { Database } from "@/lib/db"
import { billingSettings, billingTerms, client, legalCase } from "@/lib/db/schema"

/** Finds a case of the Kanzlei with its client. */
export async function findCase(db: Database | Transaction, staff: Staff, caseId: string) {
  const [row] = await db
    .select({ legalCase, client })
    .from(legalCase)
    .innerJoin(client, eq(client.id, legalCase.clientId))
    .where(and(eq(legalCase.id, caseId), eq(legalCase.organizationId, staff.organizationId)))
  if (!row) throw new BillingError("NOT_FOUND")
  return row
}

/** Locks a case for a change; its client first, like everywhere else. */
export async function openCase(tx: Transaction, staff: Staff, caseId: string) {
  const { client: owner } = await findCase(tx, staff, caseId)
  await tx.select({ id: client.id }).from(client).where(eq(client.id, owner.id)).for("key share")
  const current = await lockCase(tx, staff, caseId)
  if (!current) throw new BillingError("NOT_FOUND")
  return { owner, current }
}

/** Finds a client of the Kanzlei and keeps it from being deleted meanwhile. */
export async function openClient(tx: Transaction, staff: Staff, clientId: string) {
  const [owner] = await tx
    .select()
    .from(client)
    .where(and(eq(client.id, clientId), eq(client.organizationId, staff.organizationId)))
    .for("key share")
  if (!owner) throw new BillingError("NOT_FOUND")
  return owner
}

/** Writes the history of the case and, without details, the client's log. */
export async function logBilling(
  tx: Transaction,
  staff: Staff,
  { owner, current }: Awaited<ReturnType<typeof openCase>>,
  action: CaseLogAction,
  detail: string
) {
  await logCase(tx, current.id, staff.name, action, detail)
  await logAction(tx, staff, owner, "billing-changed")
}

export async function findSettings(db: Database | Transaction, staff: Staff) {
  const [row] = await db
    .select({
      street: billingSettings.street,
      postalCode: billingSettings.postalCode,
      city: billingSettings.city,
      taxNumber: billingSettings.taxNumber,
      vatMode: billingSettings.vatMode,
      accountHolder: billingSettings.accountHolder,
      iban: billingSettings.iban,
      bankName: billingSettings.bankName,
      paymentDays: billingSettings.paymentDays,
    })
    .from(billingSettings)
    .where(eq(billingSettings.organizationId, staff.organizationId))
  return row ?? null
}

/** The terms of a case; by law, if nothing else was agreed. */
export async function findTerms(db: Database | Transaction, caseId: string): Promise<Terms> {
  const [row] = await db.select().from(billingTerms).where(eq(billingTerms.caseId, caseId))
  if (!row) return defaultTerms
  return {
    model: row.model,
    disputeValue: row.disputeValue,
    hourlyRate: row.hourlyRate,
    increment: row.increment as Terms["increment"],
    flatFee: row.flatFee,
    agreedOn: row.agreedOn ?? "",
    note: row.note,
  }
}
