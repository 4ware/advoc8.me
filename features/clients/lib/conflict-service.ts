import { and, desc, eq, inArray, ne, sql } from "drizzle-orm"
import {
  lockClient,
  logAction,
  type Staff,
  type Transaction,
} from "@/features/clients/lib/client-access"
import { ClientError } from "@/features/clients/lib/client-error"
import { findConflicts, type KnownName } from "@/features/clients/lib/conflict-match"
import type { ConflictDecision, ConflictSearch } from "@/features/clients/types/client"
import { takeSnapshot } from "@/features/versions/lib/snapshot"
import { saveVersion } from "@/features/versions/lib/version-service"
import type { Database } from "@/lib/db"
import {
  caseParty,
  client,
  clientConflictCheck,
  clientContact,
  clientOpponent,
  legalCase,
} from "@/lib/db/schema"

/** Compares names with every client, contact, opponent and case of the Kanzlei. */
export async function searchConflicts(
  db: Database | Transaction,
  organizationId: string,
  search: ConflictSearch,
  /** The client being checked doesn't conflict with themselves. */
  exceptClientId = ""
) {
  const owner = { clientId: client.id, clientName: client.name, clientNumber: client.number }
  const scope = and(eq(client.organizationId, organizationId), ne(client.id, exceptClientId))
  const clients = await db.select({ ...owner, name: client.name }).from(client).where(scope)
  const contacts = await db
    .select({ ...owner, name: clientContact.name })
    .from(clientContact)
    .innerJoin(client, eq(client.id, clientContact.clientId))
    .where(scope)
  const opponents = await db
    .select({ ...owner, name: clientOpponent.name })
    .from(clientOpponent)
    .innerJoin(client, eq(client.id, clientOpponent.clientId))
    .where(scope)
  const parties = await db
    .select({ ...owner, name: caseParty.name, role: caseParty.role })
    .from(caseParty)
    .innerJoin(legalCase, eq(legalCase.id, caseParty.caseId))
    .innerJoin(client, eq(client.id, legalCase.clientId))
    .where(and(scope, inArray(caseParty.role, ["opponent", "co-party"])))
  const known: KnownName[] = [
    ...clients.map((row) => ({ ...row, role: "client" as const })),
    ...contacts.map((row) => ({ ...row, role: "contact" as const })),
    ...opponents.map((row) => ({ ...row, role: "opponent" as const })),
    ...parties.map((row) => ({
      ...row,
      role: row.role === "opponent" ? ("opponent" as const) : ("contact" as const),
    })),
  ]
  return findConflicts(search, known)
}

/**
 * Checks the client against everyone else and records the result. Any hit needs
 * a decision by a person; without hits the check is settled.
 */
export async function recordConflictCheck(
  tx: Transaction,
  staff: Staff,
  target: typeof client.$inferSelect
) {
  const opponents = await tx
    .select({ name: clientOpponent.name })
    .from(clientOpponent)
    .where(eq(clientOpponent.clientId, target.id))
  const inCases = await tx
    .select({ name: caseParty.name })
    .from(caseParty)
    .innerJoin(legalCase, eq(legalCase.id, caseParty.caseId))
    .where(and(eq(legalCase.clientId, target.id), eq(caseParty.role, "opponent")))
  const names = [...new Set([...opponents, ...inCases].map(({ name }) => name))]
  const matches = await searchConflicts(
    tx,
    staff.organizationId,
    { clientName: target.name, opponents: names },
    target.id
  )
  const status = matches.length ? "review" : "clear"
  await tx.insert(clientConflictCheck).values({
    clientId: target.id,
    status,
    searchedNames: [target.name, ...names],
    matches,
    checkedBy: staff.name,
    createdAt: new Date(),
  })
  await tx.update(client).set({ conflictStatus: status }).where(eq(client.id, target.id))
  await logAction(tx, staff, target, "conflict-checked")
}

export function runConflictCheck(db: Database, staff: Staff, clientId: string) {
  return db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const before = await takeSnapshot(tx, "client", target.id)
    await recordConflictCheck(tx, staff, target)
    await saveVersion(tx, staff, "client", target.id, before)
  })
}

export function decideConflict(
  db: Database,
  staff: Staff,
  clientId: string,
  { result, note }: ConflictDecision
) {
  return db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const before = await takeSnapshot(tx, "client", target.id)
    const [latest] = await tx
      .select({ id: clientConflictCheck.id })
      .from(clientConflictCheck)
      .where(eq(clientConflictCheck.clientId, target.id))
      .orderBy(desc(clientConflictCheck.createdAt))
      .limit(1)
    if (!latest) throw new ClientError("NOT_FOUND")
    await tx
      .update(clientConflictCheck)
      .set({ status: result, note, decidedBy: staff.name, decidedAt: new Date() })
      .where(eq(clientConflictCheck.id, latest.id))
    await tx.update(client).set({ conflictStatus: result }).where(eq(client.id, target.id))
    await logAction(tx, staff, target, "conflict-decided")
    await saveVersion(tx, staff, "client", target.id, before)
  })
}

/** Removes a deleted client's names from the recorded checks of others. */
export async function forgetInConflictChecks(tx: Transaction, clientId: string) {
  const checks = await tx
    .select({ id: clientConflictCheck.id, matches: clientConflictCheck.matches })
    .from(clientConflictCheck)
    .where(sql`${clientConflictCheck.matches} @> ${JSON.stringify([{ clientId }])}::jsonb`)
  for (const { id, matches } of checks) {
    await tx
      .update(clientConflictCheck)
      .set({ matches: matches.filter((match) => match.clientId !== clientId) })
      .where(eq(clientConflictCheck.id, id))
  }
}
