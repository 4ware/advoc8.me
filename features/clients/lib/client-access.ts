import { and, desc, eq, gt } from "drizzle-orm"
import { ClientError } from "@/features/clients/lib/client-error"
import type { AuditAction } from "@/features/clients/types/client"
import { canManageTeam } from "@/features/team/lib/can-manage-team"
import type { Database } from "@/lib/db"
import { client, clientAuditLog, member, user } from "@/lib/db/schema"

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0]

/** A signed-in member of a Kanzlei. Everyone there works with all its clients. */
export type Staff = {
  userId: string
  name: string
  organizationId: string
  /** Owners and admins. */
  canManage: boolean
}

export async function findStaff(
  db: Database,
  userId: string,
  organizationId: string | null | undefined
): Promise<Staff | null> {
  if (!organizationId) return null
  const [row] = await db
    .select({ role: member.role, isAdmin: user.isAdmin, name: user.name })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(and(eq(member.userId, userId), eq(member.organizationId, organizationId)))
    .limit(1)
  return row ? { userId, name: row.name, organizationId, canManage: canManageTeam(row) } : null
}

/** The client, locked until the transaction ends, if it belongs to the Kanzlei. */
export async function lockClient(tx: Transaction, staff: Staff, clientId: string) {
  const [row] = await tx
    .select()
    .from(client)
    .where(and(eq(client.id, clientId), eq(client.organizationId, staff.organizationId)))
    .for("update")
  if (!row) throw new ClientError("NOT_FOUND")
  return row
}

type Actor = { userId: string; name: string }
type LoggedClient = { id: string; number: number; organizationId: string }

export async function logAction(
  db: Database | Transaction,
  actor: Actor,
  { id, number, organizationId }: LoggedClient,
  action: AuditAction
) {
  await db.insert(clientAuditLog).values({
    organizationId,
    clientId: id,
    clientNumber: number,
    userId: actor.userId,
    userName: actor.name,
    action,
  })
}

const VIEW_INTERVAL_MS = 60 * 60 * 1000

/** Logs at most one view per person and hour; pages reload their data often. */
export async function logView(db: Database, actor: Actor, target: LoggedClient) {
  const [recent] = await db
    .select({ id: clientAuditLog.id })
    .from(clientAuditLog)
    .where(
      and(
        eq(clientAuditLog.clientId, target.id),
        eq(clientAuditLog.userId, actor.userId),
        eq(clientAuditLog.action, "viewed"),
        gt(clientAuditLog.createdAt, new Date(Date.now() - VIEW_INTERVAL_MS))
      )
    )
    .orderBy(desc(clientAuditLog.createdAt))
    .limit(1)
  if (!recent) await logAction(db, actor, target, "viewed")
}

/** Name of a client of the Kanzlei, for a form that starts with one. */
export async function findClientName(db: Database, organizationId: string, clientId: string) {
  const [row] = await db
    .select({ name: client.name })
    .from(client)
    .where(and(eq(client.id, clientId), eq(client.organizationId, organizationId)))
  return row?.name ?? null
}
