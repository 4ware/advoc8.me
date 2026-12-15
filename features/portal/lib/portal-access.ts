import { and, eq, inArray, isNotNull, notExists } from "drizzle-orm"
import type { Transaction } from "@/features/clients/lib/client-access"
import { createInvitationToken, isInvitationToken } from "@/features/team/lib/invitation-token"
import type { Database } from "@/lib/db"
import { client, clientPortalAccess, member, organization, user } from "@/lib/db/schema"

// The prefix keeps these tokens apart from those of team invitations.
const tokenSubject = (accessId: string) => `portal:${accessId}`

export function portalInvitationUrl(baseURL: string, secret: string, accessId: string) {
  const url = new URL("/portal/invitation", baseURL)
  url.searchParams.set("id", accessId)
  url.searchParams.set("token", createInvitationToken(secret, tokenSubject(accessId)))
  return url.toString()
}

/** A pending invitation, only for someone holding the link from the email. */
export async function findPortalInvitation(
  db: Database,
  secret: string,
  accessId: unknown,
  token: unknown
) {
  if (typeof accessId !== "string" || typeof token !== "string") return null
  if (!isInvitationToken(secret, tokenSubject(accessId), token)) return null
  const [row] = await db
    .select({
      id: clientPortalAccess.id,
      clientId: clientPortalAccess.clientId,
      email: clientPortalAccess.email,
      expiresAt: clientPortalAccess.expiresAt,
      acceptedAt: clientPortalAccess.acceptedAt,
      organizationName: organization.name,
    })
    .from(clientPortalAccess)
    .innerJoin(client, eq(client.id, clientPortalAccess.clientId))
    .innerJoin(organization, eq(organization.id, client.organizationId))
    .where(eq(clientPortalAccess.id, accessId))
  return row && !row.acceptedAt && row.expiresAt > new Date() ? row : null
}

export async function hasAccount(db: Database, email: string) {
  const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, email))
  return row !== undefined
}

/** Whether anyone can read the client's messages in the portal. */
export async function hasPortalAccess(db: Database | Transaction, clientId: string) {
  const [row] = await db
    .select({ id: clientPortalAccess.id })
    .from(clientPortalAccess)
    .where(
      and(eq(clientPortalAccess.clientId, clientId), isNotNull(clientPortalAccess.acceptedAt))
    )
    .limit(1)
  return row !== undefined
}

export async function isPortalUser(db: Database, userId: string) {
  const [row] = await db
    .select({ id: clientPortalAccess.id })
    .from(clientPortalAccess)
    .where(eq(clientPortalAccess.userId, userId))
    .limit(1)
  return row !== undefined
}

/** Deletes those accounts that neither a portal nor a Kanzlei needs any more. */
export async function deleteUnusedAccounts(tx: Transaction, userIds: string[]) {
  if (!userIds.length) return
  await tx
    .delete(user)
    .where(
      and(
        inArray(user.id, userIds),
        notExists(tx.select().from(member).where(eq(member.userId, user.id))),
        notExists(
          tx.select().from(clientPortalAccess).where(eq(clientPortalAccess.userId, user.id))
        )
      )
    )
}
