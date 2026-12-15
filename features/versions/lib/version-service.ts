import { and, asc, desc, eq, lt, max } from "drizzle-orm"
import type { Staff, Transaction } from "@/features/clients/lib/client-access"
import { compareValues } from "@/features/versions/lib/compare-values"
import { takeSnapshot, type Snapshot } from "@/features/versions/lib/snapshot"
import {
  VERSION_PAGE_SIZE,
  versionActionLabels,
  versionedEntityLabels,
  versionFieldLabels,
  versionFields,
  type Version,
  type VersionedEntity,
  type VersionField,
  type VersionQuery,
} from "@/features/versions/types/version"
import type { Database } from "@/lib/db"
import { document, recordVersion } from "@/lib/db/schema"

/**
 * Saves what has changed since `before`, taken with `takeSnapshot()` before the
 * change; null for a new record. The record has to be locked or new, so that
 * versions are numbered one at a time. Without a difference nothing is saved.
 */
export async function saveVersion(
  tx: Transaction,
  staff: Staff,
  entity: VersionedEntity,
  entityId: string,
  before: Snapshot | null
) {
  const after = await takeSnapshot(tx, entity, entityId)
  const owner = after ?? before
  if (!owner) return
  const changed = compareValues(before?.values ?? {}, after?.values ?? {})
  if (before && after && !Object.keys({ ...changed.before, ...changed.after }).length) return

  const isSame = and(eq(recordVersion.entity, entity), eq(recordVersion.entityId, entityId))
  if (before && before.clientId !== owner.clientId) {
    // Older versions follow the record to its new client.
    await tx.update(recordVersion).set({ clientId: owner.clientId }).where(isSame)
  }
  const [{ last }] = await tx
    .select({ last: max(recordVersion.number) })
    .from(recordVersion)
    .where(isSame)
  await tx.insert(recordVersion).values({
    organizationId: owner.organizationId,
    clientId: owner.clientId,
    entity,
    entityId,
    number: (last ?? 0) + 1,
    title: owner.title,
    action: !before ? "created" : after ? "updated" : "deleted",
    userId: staff.userId,
    userName: staff.name,
    before: before && changed.before,
    after: after && changed.after,
    createdAt: new Date(),
  })
}

type Row = typeof recordVersion.$inferSelect

const getChanges = ({ before, after }: Row) =>
  versionFields
    .filter((field) => before?.[field] || after?.[field])
    .map((field) => ({
      field,
      before: before?.[field] ?? null,
      after: after?.[field] ?? null,
    }))

/** Newest first, for one record or the whole Kanzlei. */
export async function listVersions(
  db: Database,
  staff: Staff,
  { entity, entityId, action, before }: VersionQuery
): Promise<{ versions: Version[]; hasMore: boolean }> {
  const rows = await db
    .select({ row: recordVersion, documentId: document.id })
    .from(recordVersion)
    // Nothing else can be deleted without its versions.
    .leftJoin(
      document,
      and(eq(recordVersion.entity, "document"), eq(document.id, recordVersion.entityId))
    )
    .where(
      and(
        eq(recordVersion.organizationId, staff.organizationId),
        entity && eq(recordVersion.entity, entity),
        entityId ? eq(recordVersion.entityId, entityId) : undefined,
        action && eq(recordVersion.action, action),
        before ? lt(recordVersion.id, before) : undefined
      )
    )
    .orderBy(desc(recordVersion.id))
    .limit(VERSION_PAGE_SIZE + 1)
  return {
    versions: rows.slice(0, VERSION_PAGE_SIZE).map(({ row, documentId }) => ({
      id: row.id,
      entity: row.entity,
      entityId: row.entityId,
      number: row.number,
      title: row.title,
      action: row.action,
      userName: row.userName,
      createdAt: row.createdAt.getTime(),
      isDeleted: row.entity === "document" && !documentId,
      changes: getChanges(row),
    })),
    hasMore: rows.length > VERSION_PAGE_SIZE,
  }
}

/** Other people's data, which a request for information doesn't cover. */
const thirdPartyFields: VersionField[] = ["opponents", "parties", "conflictStatus"]

/** For a request for information about a client. */
export async function describeVersions(db: Database, clientId: string) {
  const rows = await db
    .select()
    .from(recordVersion)
    .where(eq(recordVersion.clientId, clientId))
    .orderBy(asc(recordVersion.id))
  return rows.flatMap((row) => {
    const changes = getChanges(row).filter(({ field }) => !thirdPartyFields.includes(field))
    if (!changes.length) return []
    return {
      Zeitpunkt: row.createdAt.toISOString(),
      Bereich: versionedEntityLabels[row.entity],
      Bezeichnung: row.title,
      Version: row.number,
      Aktion: versionActionLabels[row.action],
      Person: row.userName,
      Änderungen: changes.map(({ field, before, after }) => ({
        Feld: versionFieldLabels[field],
        Vorher: before,
        Nachher: after,
      })),
    }
  })
}
