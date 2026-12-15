import { and, asc, eq } from "drizzle-orm"
import { canManageTeam } from "@/features/team/lib/can-manage-team"
import type { Team, TeamErrorCode, UpdateMemberValues } from "@/features/team/types/team"
import type { Database } from "@/lib/db"
import { invitation, member, session, user } from "@/lib/db/schema"

/** A signed-in owner or admin, and the Kanzlei they manage. */
export type TeamManager = { userId: string; organizationId: string }

export async function findTeamManager(
  db: Database,
  userId: string,
  organizationId: string | null | undefined
): Promise<TeamManager | null> {
  if (!organizationId) return null
  const [row] = await db
    .select({ role: member.role, isAdmin: user.isAdmin })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(and(eq(member.userId, userId), eq(member.organizationId, organizationId)))
    .limit(1)
  return row && canManageTeam(row) ? { userId, organizationId } : null
}

export async function getTeam(db: Database, manager: TeamManager): Promise<Team> {
  const [members, invitations] = await Promise.all([
    db
      .select({
        id: member.id,
        userId: member.userId,
        name: user.name,
        email: user.email,
        position: member.position,
        role: member.role,
        isAdmin: user.isAdmin,
      })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(eq(member.organizationId, manager.organizationId))
      .orderBy(asc(member.createdAt)),
    db
      .select()
      .from(invitation)
      .where(
        and(
          eq(invitation.organizationId, manager.organizationId),
          eq(invitation.status, "pending")
        )
      )
      .orderBy(asc(invitation.createdAt)),
  ])
  return {
    members: members.map(({ userId, role, isAdmin, ...row }) => ({
      ...row,
      isOwner: role === "owner",
      isAdmin: role === "admin" && isAdmin,
      isSelf: userId === manager.userId,
    })),
    invitations: invitations.map((row) => ({
      id: row.id,
      email: row.email,
      position: row.position,
      isAdmin: row.role === "admin",
      expiresAt: row.expiresAt.getTime(),
      expired: row.expiresAt < new Date(),
    })),
  }
}

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0]

async function findMember(tx: Transaction, manager: TeamManager, memberId: string) {
  const [row] = await tx
    .select({ id: member.id, userId: member.userId, role: member.role })
    .from(member)
    .where(
      and(eq(member.id, memberId), eq(member.organizationId, manager.organizationId))
    )
    .for("update")
  return row
}

/** Returns an error code, or null when the change was saved. */
export function updateMember(
  db: Database,
  manager: TeamManager,
  memberId: string,
  { position, isAdmin }: UpdateMemberValues
): Promise<TeamErrorCode | null> {
  return db.transaction(async (tx) => {
    const target = await findMember(tx, manager, memberId)
    if (!target) return "NOT_FOUND"
    const isOwner = target.role === "owner"
    const isSelf = target.userId === manager.userId
    if (isOwner && !isSelf) return "OWNER_PROTECTED"
    if (isOwner && isAdmin) return "OWNER_PROTECTED"
    if (!isOwner && isSelf && !isAdmin) return "OWN_ACCOUNT"

    await tx
      .update(member)
      .set(isOwner ? { position } : { position, role: isAdmin ? "admin" : "member" })
      .where(eq(member.id, target.id))
    if (!isOwner) {
      await tx.update(user).set({ isAdmin }).where(eq(user.id, target.userId))
    }
    return null
  })
}

/** Ends the membership and all sessions. The user account itself remains. */
export function removeMember(
  db: Database,
  manager: TeamManager,
  memberId: string
): Promise<TeamErrorCode | null> {
  return db.transaction(async (tx) => {
    const target = await findMember(tx, manager, memberId)
    if (!target) return "NOT_FOUND"
    if (target.role === "owner") return "OWNER_PROTECTED"
    if (target.userId === manager.userId) return "OWN_ACCOUNT"

    await tx.delete(member).where(eq(member.id, target.id))
    await tx.update(user).set({ isAdmin: false }).where(eq(user.id, target.userId))
    await tx.delete(session).where(eq(session.userId, target.userId))
    return null
  })
}

export async function findPendingInvitation(
  db: Database,
  manager: TeamManager,
  invitationId: string
) {
  const [row] = await db
    .select()
    .from(invitation)
    .where(
      and(
        eq(invitation.id, invitationId),
        eq(invitation.organizationId, manager.organizationId),
        eq(invitation.status, "pending")
      )
    )
  return row
}
