import { and, eq, sql } from "drizzle-orm"
import { lockClient, logAction, type Staff } from "@/features/clients/lib/client-access"
import { ClientError } from "@/features/clients/lib/client-error"
import { recordConflictCheck } from "@/features/clients/lib/conflict-service"
import { getToday } from "@/features/clients/lib/retention"
import type {
  CommunicationInput,
  ContactInput,
  OpponentInput,
} from "@/features/clients/types/client"
import { hasPortalAccess } from "@/features/portal/lib/portal-access"
import { takeSnapshot } from "@/features/versions/lib/snapshot"
import { saveVersion } from "@/features/versions/lib/version-service"
import type { Database } from "@/lib/db"
import { clientCommunication, clientContact, clientOpponent } from "@/lib/db/schema"

/** Written by the client in the portal. */
export const isClientMessage = and(
  eq(clientCommunication.channel, "portal"),
  eq(clientCommunication.direction, "inbound")
)

/** Adds a contact, or changes the one with the given id. */
export function saveContact(
  db: Database,
  staff: Staff,
  clientId: string,
  input: ContactInput,
  contactId?: string
) {
  return db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const before = await takeSnapshot(tx, "client", target.id)
    if (contactId) {
      const updated = await tx
        .update(clientContact)
        .set(input)
        .where(and(eq(clientContact.id, contactId), eq(clientContact.clientId, target.id)))
        .returning({ id: clientContact.id })
      if (!updated.length) throw new ClientError("NOT_FOUND")
    } else {
      await tx.insert(clientContact).values({ ...input, clientId: target.id })
    }
    await logAction(tx, staff, target, "contacts-changed")
    await saveVersion(tx, staff, "client", target.id, before)
  })
}

export function deleteContact(
  db: Database,
  staff: Staff,
  clientId: string,
  contactId: string
) {
  return db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const before = await takeSnapshot(tx, "client", target.id)
    const deleted = await tx
      .delete(clientContact)
      .where(and(eq(clientContact.id, contactId), eq(clientContact.clientId, target.id)))
      .returning({ id: clientContact.id })
    if (!deleted.length) throw new ClientError("NOT_FOUND")
    await logAction(tx, staff, target, "contacts-changed")
    await saveVersion(tx, staff, "client", target.id, before)
  })
}

/** Returns the entry's id and whether the client can see it in the portal. */
export function addCommunication(
  db: Database,
  staff: Staff,
  clientId: string,
  input: CommunicationInput
) {
  return db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const before = await takeSnapshot(tx, "client", target.id)
    if (input.contactId) {
      const [contact] = await tx
        .select({ id: clientContact.id })
        .from(clientContact)
        .where(
          and(eq(clientContact.id, input.contactId), eq(clientContact.clientId, target.id))
        )
      if (!contact) throw new ClientError("INVALID_REFERENCE")
    }
    const today = getToday()
    if (input.occurredOn > today) throw new ClientError("INVALID_DATE")

    const isPortal = input.channel === "portal"
    if (isPortal && !(await hasPortalAccess(tx, target.id))) {
      throw new ClientError("NO_PORTAL_ACCESS")
    }
    // Internal notes are never shown to the client, portal messages always are.
    const visibleToClient = isPortal || (input.channel !== "note" && input.visibleToClient)
    const isToday = isPortal || input.occurredOn === today
    const [created] = await tx
      .insert(clientCommunication)
      .values({
        clientId: target.id,
        contactId: input.contactId || null,
        authorUserId: staff.userId,
        authorName: staff.name,
        channel: input.channel,
        direction: isPortal ? "outbound" : input.direction,
        // Only the day is known; noon is the same day in every time zone here.
        occurredAt: isToday ? new Date() : new Date(`${input.occurredOn}T12:00:00Z`),
        subject: input.subject,
        content: input.content,
        visibleToClient,
      })
      .returning({ id: clientCommunication.id })
    await logAction(tx, staff, target, "communication-added")
    await saveVersion(tx, staff, "client", target.id, before)
    return { id: created.id, visibleToClient }
  })
}

/** The client's message is no longer new, for everyone in the Kanzlei. */
export async function markMessageRead(
  db: Database,
  staff: Staff,
  clientId: string,
  communicationId: string
) {
  await db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const updated = await tx
      .update(clientCommunication)
      .set({ readAt: sql`coalesce(${clientCommunication.readAt}, ${new Date().toISOString()})` })
      .where(
        and(
          eq(clientCommunication.id, communicationId),
          eq(clientCommunication.clientId, target.id),
          isClientMessage
        )
      )
      .returning({ id: clientCommunication.id })
    if (!updated.length) throw new ClientError("NOT_FOUND")
  })
}

export function deleteCommunication(
  db: Database,
  staff: Staff,
  clientId: string,
  communicationId: string
) {
  return db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const before = await takeSnapshot(tx, "client", target.id)
    const scope = and(
      eq(clientCommunication.id, communicationId),
      eq(clientCommunication.clientId, target.id)
    )
    const [entry] = await tx.select().from(clientCommunication).where(scope)
    if (!entry) throw new ClientError("NOT_FOUND")
    // Portal messages have been sent, so neither side can take them back.
    if (
      entry.channel === "portal" ||
      !(staff.canManage || entry.authorUserId === staff.userId)
    ) {
      throw new ClientError("PROTECTED_ENTRY")
    }
    await tx.delete(clientCommunication).where(scope)
    await logAction(tx, staff, target, "communication-deleted")
    await saveVersion(tx, staff, "client", target.id, before)
  })
}

/** A new name on the other side always triggers a new conflict check. */
export function addOpponent(
  db: Database,
  staff: Staff,
  clientId: string,
  input: OpponentInput
) {
  return db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const before = await takeSnapshot(tx, "client", target.id)
    await tx.insert(clientOpponent).values({ ...input, clientId: target.id })
    await logAction(tx, staff, target, "opponents-changed")
    await recordConflictCheck(tx, staff, target)
    await saveVersion(tx, staff, "client", target.id, before)
  })
}

export function deleteOpponent(
  db: Database,
  staff: Staff,
  clientId: string,
  opponentId: string
) {
  return db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const before = await takeSnapshot(tx, "client", target.id)
    const deleted = await tx
      .delete(clientOpponent)
      .where(and(eq(clientOpponent.id, opponentId), eq(clientOpponent.clientId, target.id)))
      .returning({ id: clientOpponent.id })
    if (!deleted.length) throw new ClientError("NOT_FOUND")
    await logAction(tx, staff, target, "opponents-changed")
    await saveVersion(tx, staff, "client", target.id, before)
  })
}
