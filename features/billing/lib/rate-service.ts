import { and, asc, eq, isNull } from "drizzle-orm"
import { logBilling, openCase } from "@/features/billing/lib/billing-access"
import { BillingError } from "@/features/billing/lib/billing-error"
import type { Rates } from "@/features/billing/types/billing"
import { logAction, type Staff, type Transaction } from "@/features/clients/lib/client-access"
import { memberPositions, type MemberPosition } from "@/features/team/types/team"
import type { Database } from "@/lib/db"
import {
  billingTerms,
  client,
  clientRate,
  legalCase,
  member,
  organization,
  organizationRate,
  timeEntry,
} from "@/lib/db/schema"

type Reader = Database | Transaction

/** What a time belongs to: a case or, without one, a client. */
export type TimeOwner = { caseId: string | null; clientId: string | null }

type RateRow = { position: MemberPosition; hourlyRate: number }

function toRates(rows: RateRow[]): Rates {
  const find = (position: MemberPosition) =>
    rows.find((row) => row.position === position)?.hourlyRate ?? null
  return { lawyer: find("lawyer"), employee: find("employee"), trainee: find("trainee") }
}
const toRows = (rates: Rates): RateRow[] =>
  memberPositions.flatMap((position) => {
    const hourlyRate = rates[position]
    return hourlyRate === null ? [] : [{ position, hourlyRate }]
  })

const findClientRates = async (db: Reader, clientId: string) =>
  toRates(await db.select().from(clientRate).where(eq(clientRate.clientId, clientId)))

/** The usual rates of the Kanzlei. */
export const findOrganizationRates = async (db: Reader, staff: Staff) =>
  toRates(
    await db
      .select()
      .from(organizationRate)
      .where(eq(organizationRate.organizationId, staff.organizationId))
  )

export async function saveOrganizationRates(db: Database, staff: Staff, rates: Rates) {
  if (!staff.canManage) throw new BillingError("FORBIDDEN")
  const { organizationId } = staff
  await db.transaction(async (tx) => {
    // Two people saving at once would otherwise add the same rows.
    await tx
      .select({ id: organization.id })
      .from(organization)
      .where(eq(organization.id, organizationId))
      .for("update")
    await tx.delete(organizationRate).where(eq(organizationRate.organizationId, organizationId))
    const rows = toRows(rates).map((row) => ({ ...row, organizationId }))
    if (rows.length) await tx.insert(organizationRate).values(rows)
  })
}

/** The client's rates, with those of the Kanzlei where the client has none. */
async function findUsualRates(db: Reader, staff: Staff, clientId: string): Promise<Rates> {
  const own = await findClientRates(db, clientId)
  const usual = await findOrganizationRates(db, staff)
  return {
    lawyer: own.lawyer ?? usual.lawyer,
    employee: own.employee ?? usual.employee,
    trainee: own.trainee ?? usual.trainee,
  }
}

/**
 * The rates that apply in a case: its own, else the client's for the position,
 * else that of the Kanzlei. Null if there is none at all.
 */
export async function findCaseRates(
  db: Reader,
  staff: Staff,
  caseId: string
): Promise<Rates> {
  const [row] = await db
    .select({ clientId: legalCase.clientId, caseRate: billingTerms.hourlyRate })
    .from(legalCase)
    .leftJoin(billingTerms, eq(billingTerms.caseId, legalCase.id))
    .where(and(eq(legalCase.id, caseId), eq(legalCase.organizationId, staff.organizationId)))
  if (!row) throw new BillingError("NOT_FOUND")
  if (row.caseRate) {
    return { lawyer: row.caseRate, employee: row.caseRate, trainee: row.caseRate }
  }
  return findUsualRates(db, staff, row.clientId)
}

/** The rate for the time of one person; null without a rate or if they have left. */
export async function findRate(
  db: Reader,
  staff: Staff,
  { caseId, clientId }: TimeOwner,
  userId: string | null
) {
  if (!userId) return null
  const [row] = await db
    .select({ position: member.position })
    .from(member)
    .where(and(eq(member.userId, userId), eq(member.organizationId, staff.organizationId)))
  if (!row) return null
  if (caseId) return (await findCaseRates(db, staff, caseId))[row.position]
  return clientId ? (await findUsualRates(db, staff, clientId))[row.position] : null
}

/** Gives the current rates to all times of a case, or of a client without one, that aren't billed yet. */
export async function applyRates(tx: Transaction, staff: Staff, owner: TimeOwner) {
  const isOpen = and(
    owner.caseId
      ? eq(timeEntry.caseId, owner.caseId)
      : eq(timeEntry.clientId, owner.clientId ?? ""),
    isNull(timeEntry.invoiceId)
  )
  const people = await tx
    .selectDistinct({ userId: timeEntry.userId })
    .from(timeEntry)
    .where(isOpen)
  for (const { userId } of people) {
    const hourlyRate = await findRate(tx, staff, owner, userId)
    if (hourlyRate === null) continue
    await tx
      .update(timeEntry)
      .set({ hourlyRate })
      .where(and(isOpen, userId ? eq(timeEntry.userId, userId) : isNull(timeEntry.userId)))
  }
  return people.length > 0
}

const ownClient = (staff: Staff, clientId: string) =>
  and(eq(client.id, clientId), eq(client.organizationId, staff.organizationId))

export async function getClientRates(db: Database, staff: Staff, clientId: string) {
  const [owner] = await db.select({ id: client.id }).from(client).where(ownClient(staff, clientId))
  if (!owner) throw new BillingError("NOT_FOUND")
  const [rates, usualRates] = await Promise.all([
    findClientRates(db, clientId),
    findOrganizationRates(db, staff),
  ])
  return { rates, usualRates }
}

export function saveClientRates(
  db: Database,
  staff: Staff,
  clientId: string,
  { rates, applyRate }: { rates: Rates; applyRate: boolean }
) {
  return db.transaction(async (tx) => {
    // The client is locked before its cases, like everywhere else.
    const [owner] = await tx.select().from(client).where(ownClient(staff, clientId)).for("update")
    if (!owner) throw new BillingError("NOT_FOUND")
    await tx.delete(clientRate).where(eq(clientRate.clientId, clientId))
    const rows = toRows(rates).map((row) => ({ ...row, clientId }))
    if (rows.length) await tx.insert(clientRate).values(rows)
    await logAction(tx, staff, owner, "billing-changed")
    if (!applyRate) return

    await applyRates(tx, staff, { caseId: null, clientId })
    const cases = await tx
      .select({ id: legalCase.id, caseRate: billingTerms.hourlyRate })
      .from(legalCase)
      .leftJoin(billingTerms, eq(billingTerms.caseId, legalCase.id))
      .where(eq(legalCase.clientId, clientId))
      .orderBy(asc(legalCase.id))
    for (const { id, caseRate } of cases) {
      // A rate agreed for the case goes first.
      if (caseRate) continue
      const target = await openCase(tx, staff, id)
      if (await applyRates(tx, staff, { caseId: id, clientId: null })) {
        await logBilling(tx, staff, target, "terms-changed", "Stundensätze des Mandanten übernommen")
      }
    }
  })
}
