import { and, eq, isNotNull, max, sql } from "drizzle-orm"
import type { Transaction } from "@/features/clients/lib/client-access"
import type { Database } from "@/lib/db"
import { client, invoice } from "@/lib/db/schema"

/** Invoices are kept for eight years after the year of issue (§ 14b UStG). */
const RETENTION_YEARS = 8

/** The last day on which the client's invoices have to be kept; null without any. */
export async function getInvoicesRetainedUntil(db: Database | Transaction, clientId: string) {
  const [{ last }] = await db
    .select({ last: max(invoice.issuedOn) })
    .from(invoice)
    .where(and(eq(invoice.clientId, clientId), isNotNull(invoice.issuedOn)))
  return last ? `${Number(last.slice(0, 4)) + RETENTION_YEARS}-12-31` : null
}

/** For queries about clients. */
export const hasRetainedInvoices = sql<boolean>`exists (
  select 1 from ${invoice}
  where ${invoice.clientId} = ${client.id}
  and extract(year from ${invoice.issuedOn}) + ${sql.raw(String(RETENTION_YEARS))}
    >= extract(year from now() at time zone 'Europe/Berlin')
)`
