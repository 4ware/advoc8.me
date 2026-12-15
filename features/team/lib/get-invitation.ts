import { and, eq, gt } from "drizzle-orm"
import { isInvitationToken } from "@/features/team/lib/invitation-token"
import type { MemberPosition } from "@/features/team/types/team"
import type { Database } from "@/lib/db"
import { invitation, member, organization, user } from "@/lib/db/schema"

export type InvitationDetails = {
  id: string
  email: string
  position: MemberPosition
  organizationName: string
  inviterName: string
  /** What is known about the invited address. */
  account: "none" | "available" | "in-organization"
}

/** A pending invitation, only for someone holding the link from the email. */
export async function getInvitation(
  db: Database,
  secret: string,
  id: unknown,
  token: unknown
): Promise<InvitationDetails | null> {
  if (typeof id !== "string" || typeof token !== "string") return null
  if (!isInvitationToken(secret, id, token)) return null

  const [row] = await db
    .select({
      id: invitation.id,
      email: invitation.email,
      position: invitation.position,
      organizationName: organization.name,
      inviterName: user.name,
    })
    .from(invitation)
    .innerJoin(organization, eq(organization.id, invitation.organizationId))
    .innerJoin(user, eq(user.id, invitation.inviterId))
    .where(
      and(
        eq(invitation.id, id),
        eq(invitation.status, "pending"),
        gt(invitation.expiresAt, new Date())
      )
    )
  if (!row) return null

  const [existing] = await db
    .select({ membershipId: member.id })
    .from(user)
    .leftJoin(member, eq(member.userId, user.id))
    .where(eq(user.email, row.email))
    .limit(1)
  const account = !existing
    ? "none"
    : existing.membershipId
      ? "in-organization"
      : "available"
  return { ...row, account }
}
