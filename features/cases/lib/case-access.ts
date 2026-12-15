import { and, eq } from "drizzle-orm"
import type { CaseLogAction } from "@/features/cases/types/case"
import type { Staff, Transaction } from "@/features/clients/lib/client-access"
import type { Database } from "@/lib/db"
import { caseLog, client, legalCase } from "@/lib/db/schema"

/** The case, locked until the transaction ends, if it belongs to the Kanzlei. */
export async function lockCase(tx: Transaction, staff: Staff, caseId: string) {
  const [row] = await tx
    .select()
    .from(legalCase)
    .where(and(eq(legalCase.id, caseId), eq(legalCase.organizationId, staff.organizationId)))
    .for("update")
  return row as typeof row | undefined
}

/** Adds to the history of a case and marks it as recently used. */
export async function logCase(
  tx: Transaction,
  caseId: string,
  userName: string,
  action: CaseLogAction,
  detail = ""
) {
  // The app's clock, so entries made in one transaction keep their order.
  const now = new Date()
  await tx.insert(caseLog).values({ caseId, userName, action, detail, createdAt: now })
  await tx.update(legalCase).set({ updatedAt: now }).where(eq(legalCase.id, caseId))
}

/** A case with its client, for a form that starts with one. */
export async function findCaseLabel(db: Database, organizationId: string, caseId: string) {
  const [row] = await db
    .select({ id: legalCase.id, clientId: client.id, clientName: client.name })
    .from(legalCase)
    .innerJoin(client, eq(client.id, legalCase.clientId))
    .where(and(eq(legalCase.id, caseId), eq(legalCase.organizationId, organizationId)))
  return row ?? null
}
