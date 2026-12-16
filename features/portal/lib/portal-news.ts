import { and, asc, count, eq, isNull, sql } from "drizzle-orm"
import type { Staff } from "@/features/clients/lib/client-access"
import { isClientMessage } from "@/features/clients/lib/client-records"
import type { PortalNews } from "@/features/clients/types/client"
import type { Database } from "@/lib/db"
import { client, clientCommunication, clientIntake, document } from "@/lib/db/schema"

/** Everything clients did that nobody in the Kanzlei has looked at yet. */
export async function listPortalNews(db: Database, staff: Staff): Promise<PortalNews> {
  const inKanzlei = eq(client.organizationId, staff.organizationId)
  const total = sql<number>`${count()}`.mapWith(Number)
  const [messages, documents, intakes] = await Promise.all([
    db
      .select({ clientId: client.id, clientName: client.name, total })
      .from(clientCommunication)
      .innerJoin(client, eq(client.id, clientCommunication.clientId))
      .where(and(inKanzlei, isClientMessage, isNull(clientCommunication.readAt)))
      .groupBy(client.id)
      .orderBy(asc(client.name)),
    db
      .select({ clientId: client.id, clientName: client.name, total })
      .from(document)
      .innerJoin(client, eq(client.id, document.clientId))
      .where(and(inKanzlei, eq(document.fromClient, true), isNull(document.seenAt)))
      .groupBy(client.id)
      .orderBy(asc(client.name)),
    db
      .select({ clientId: client.id, clientName: client.name })
      .from(clientIntake)
      .innerJoin(client, eq(client.id, clientIntake.clientId))
      .where(and(inKanzlei, eq(clientIntake.status, "submitted")))
      .orderBy(asc(client.name)),
  ])
  const news = new Map<string, PortalNews[number]>()
  const entryOf = ({ clientId, clientName }: { clientId: string; clientName: string }) => {
    const entry = news.get(clientId) ?? {
      clientId,
      clientName,
      messages: 0,
      documents: 0,
      hasIntake: false,
    }
    news.set(clientId, entry)
    return entry
  }
  for (const row of messages) entryOf(row).messages = row.total
  for (const row of documents) entryOf(row).documents = row.total
  for (const row of intakes) entryOf(row).hasIntake = true
  return [...news.values()].sort((a, b) => a.clientName.localeCompare(b.clientName, "de"))
}
