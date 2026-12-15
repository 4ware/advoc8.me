import { and, eq } from "drizzle-orm"
import type { Workspace } from "@/features/dashboard/types/dashboard"
import { canManageTeam } from "@/features/team/lib/can-manage-team"
import { getDb, type Database } from "@/lib/db"
import { member, organization, user } from "@/lib/db/schema"

/** The active Kanzlei, only if the user still belongs to it. */
export async function getWorkspace(
  userId: string,
  organizationId: string | null | undefined,
  db: Pick<Database, "select"> = getDb()
): Promise<Workspace | null> {
  if (!organizationId) return null
  const [row] = await db
    .select({
      id: organization.id,
      name: organization.name,
      role: member.role,
      isAdmin: user.isAdmin,
    })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .innerJoin(user, eq(user.id, member.userId))
    .where(and(eq(member.userId, userId), eq(member.organizationId, organizationId)))
    .limit(1)
  if (!row) return null
  const { isAdmin, ...workspace } = row
  return { ...workspace, canManageTeam: canManageTeam({ role: row.role, isAdmin }) }
}
