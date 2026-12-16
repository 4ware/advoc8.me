import { eq } from "drizzle-orm"
import { findCase, findSettings, findTerms, logBilling, openCase } from "@/features/billing/lib/billing-access"
import { BillingError } from "@/features/billing/lib/billing-error"
import { applyRates, findCaseRates } from "@/features/billing/lib/rate-service"
import { writeAgreement } from "@/features/billing/lib/agreement-text"
import {
  billingModelLabels,
  normalizeIban,
  type BillingSettings,
  type Terms,
} from "@/features/billing/types/billing"
import type { Staff } from "@/features/clients/lib/client-access"
import { getToday } from "@/features/clients/lib/retention"
import { generateDocument } from "@/features/documents/lib/document-service"
import type { Database } from "@/lib/db"
import { billingSettings, billingTerms, organization } from "@/lib/db/schema"
import { formatMoney } from "@/lib/money"

export async function saveSettings(db: Database, staff: Staff, input: BillingSettings) {
  if (!staff.canManage) throw new BillingError("FORBIDDEN")
  const values = { ...input, iban: normalizeIban(input.iban) }
  await db
    .insert(billingSettings)
    .values({ ...values, organizationId: staff.organizationId })
    .onConflictDoUpdate({ target: billingSettings.organizationId, set: values })
}

export async function getTerms(db: Database, staff: Staff, caseId: string) {
  await findCase(db, staff, caseId)
  const terms = await findTerms(db, caseId)
  const rates = await findCaseRates(db, staff, caseId)
  return { ...terms, rates }
}

const describeTerms = ({ model, hourlyRate, flatFee }: Terms) =>
  model === "hourly"
    ? `${billingModelLabels.hourly} ${hourlyRate ? formatMoney(hourlyRate) : "wie beim Mandanten"}`
    : model === "flat"
      ? `${billingModelLabels.flat} ${formatMoney(flatFee)}`
      : billingModelLabels.rvg

export function saveTerms(
  db: Database,
  staff: Staff,
  caseId: string,
  { terms, applyRate }: { terms: Terms; applyRate: boolean }
) {
  if (terms.agreedOn > getToday()) throw new BillingError("INVALID_DATE")
  return db.transaction(async (tx) => {
    const target = await openCase(tx, staff, caseId)
    const values = { ...terms, agreedOn: terms.agreedOn || null }
    await tx
      .insert(billingTerms)
      .values({ ...values, caseId })
      .onConflictDoUpdate({ target: billingTerms.caseId, set: values })
    if (terms.model === "hourly") {
      const rates = await findCaseRates(tx, staff, caseId)
      if (!Object.values(rates).some(Boolean)) throw new BillingError("RATE_MISSING")
    }
    if (applyRate) await applyRates(tx, staff, { caseId, clientId: null })
    await logBilling(tx, staff, target, "terms-changed", describeTerms(terms))
  })
}

/** Writes the fee agreement as a Word document in the case, to be checked and signed. */
export async function createAgreement(db: Database, staff: Staff, caseId: string) {
  const { client, legalCase } = await findCase(db, staff, caseId)
  const [terms, settings, [{ name }]] = await Promise.all([
    findTerms(db, caseId),
    findSettings(db, staff),
    db
      .select({ name: organization.name })
      .from(organization)
      .where(eq(organization.id, staff.organizationId)),
  ])
  if (!settings) throw new BillingError("SETTINGS_MISSING")
  const rates = await findCaseRates(db, staff, caseId)
  return generateDocument(db, staff, {
    title: "Vergütungsvereinbarung",
    category: "contract",
    clientId: client.id,
    caseId,
    format: "docx",
    content: writeAgreement({
      terms,
      rates,
      kanzlei: { name, ...settings },
      client,
      caseTitle: legalCase.title,
      caseReference: legalCase.reference,
    }),
  })
}
