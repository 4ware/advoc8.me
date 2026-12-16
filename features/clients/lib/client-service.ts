import { and, asc, count, desc, eq, ilike, inArray, lt, max, ne, or, sql } from "drizzle-orm"
import {
  getInvoicesRetainedUntil,
  hasRetainedInvoices,
} from "@/features/billing/lib/invoice-retention"
import {
  lockClient,
  logAction,
  logView,
  type Staff,
  type Transaction,
} from "@/features/clients/lib/client-access"
import { ClientError } from "@/features/clients/lib/client-error"
import { getClientName } from "@/features/clients/lib/client-name"
import {
  forgetInConflictChecks,
  recordConflictCheck,
} from "@/features/clients/lib/conflict-service"
import {
  getRetainedUntil,
  getRetentionCutoff,
  getToday,
  isDeletable,
} from "@/features/clients/lib/retention"
import {
  CLIENT_LIST_LIMIT,
  type Activity,
  type ClientDetail,
  type ClientInput,
  type ClientListQuery,
  type CreateClientValues,
  type StatusInput,
} from "@/features/clients/types/client"
import { deleteUnusedAccounts } from "@/features/portal/lib/portal-access"
import { discardFiles, emptyTrash } from "@/features/documents/lib/document-files"
import { takeSnapshot } from "@/features/versions/lib/snapshot"
import { saveVersion } from "@/features/versions/lib/version-service"
import { runWorkflows } from "@/features/workflows/lib/run-workflows"
import type { Database } from "@/lib/db"
import {
  client,
  clientAuditLog,
  clientCommunication,
  clientConflictCheck,
  clientContact,
  clientOpponent,
  clientPortalAccess,
  legalCase,
  member,
  organization,
  task,
  user,
} from "@/lib/db/schema"

export async function listClients(
  db: Database,
  staff: Staff,
  { search, filter }: ClientListQuery
) {
  const pattern = `%${(search ?? "").replace(/[\\%_]/g, "\\$&")}%`
  const where = and(
    eq(client.organizationId, staff.organizationId),
    search
      ? or(
          ilike(client.name, pattern),
          ilike(client.email, pattern),
          ilike(client.city, pattern),
          sql`${client.number}::text = ${search}`
        )
      : undefined,
    filter === "deletion-due"
      ? and(
          eq(client.status, "ended"),
          lt(client.endedOn, getRetentionCutoff()),
          sql`not ${hasRetainedInvoices}`
        )
      : filter
        ? eq(client.status, filter)
        : undefined
  )
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ client, responsible: user.name, hasRetainedInvoices })
      .from(client)
      .leftJoin(user, eq(user.id, client.responsibleUserId))
      .where(where)
      .orderBy(asc(client.name), asc(client.number))
      .limit(CLIENT_LIST_LIMIT),
    db.select({ total: count() }).from(client).where(where),
  ])
  return {
    total,
    clients: rows.map(({ client: row, responsible, hasRetainedInvoices: isRetained }) => ({
      id: row.id,
      number: row.number,
      name: row.name,
      type: row.type,
      email: row.email,
      phone: row.phone,
      city: row.city,
      status: row.status,
      conflictStatus: row.conflictStatus,
      responsible,
      deletionDue: row.status === "ended" && isDeletable(row) && !isRetained,
    })),
  }
}

/** Team members who can be responsible for a client. */
export function listColleagues(db: Database, staff: Staff) {
  return db
    .select({ userId: user.id, name: user.name })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(member.organizationId, staff.organizationId))
    .orderBy(asc(user.name))
}

async function toColumns(tx: Transaction, staff: Staff, input: ClientInput) {
  if (input.responsibleUserId) {
    const [colleague] = await tx
      .select({ id: member.id })
      .from(member)
      .where(
        and(
          eq(member.userId, input.responsibleUserId),
          eq(member.organizationId, staff.organizationId)
        )
      )
    if (!colleague) throw new ClientError("INVALID_REFERENCE")
  }
  const isCompany = input.type === "company"
  // Fields of the other type are hidden in the form, so they aren't kept.
  const fields = {
    ...input,
    salutation: isCompany ? "" : input.salutation,
    firstName: isCompany ? "" : input.firstName,
    lastName: isCompany ? "" : input.lastName,
    companyName: isCompany ? input.companyName : "",
    registerNumber: isCompany ? input.registerNumber : "",
    birthDate: isCompany ? null : input.birthDate || null,
    responsibleUserId: input.responsibleUserId || null,
    privacyNoticeOn: input.privacyNoticeOn || null,
    emailConsentOn: input.emailConsentOn || null,
  }
  return { ...fields, name: getClientName(fields) }
}

export function createClient(
  db: Database,
  staff: Staff,
  { opponents, ...input }: CreateClientValues
) {
  return db.transaction(async (tx) => {
    // Locking the Kanzlei hands out one number at a time.
    await tx
      .select({ id: organization.id })
      .from(organization)
      .where(eq(organization.id, staff.organizationId))
      .for("update")
    // The log also knows deleted clients, whose numbers stay taken.
    const [{ last }] = await tx
      .select({ last: max(clientAuditLog.clientNumber) })
      .from(clientAuditLog)
      .where(eq(clientAuditLog.organizationId, staff.organizationId))
    const [created] = await tx
      .insert(client)
      .values({
        ...(await toColumns(tx, staff, input)),
        organizationId: staff.organizationId,
        number: (last ?? 0) + 1,
      })
      .returning()
    await logAction(tx, staff, created, "created")
    if (opponents.length) {
      await tx
        .insert(clientOpponent)
        .values(opponents.map((name) => ({ clientId: created.id, name })))
    }
    await recordConflictCheck(tx, staff, created)
    await saveVersion(tx, staff, "client", created.id, null)
    return { id: created.id }
  })
}

export async function getClient(
  db: Database,
  staff: Staff,
  clientId: string
): Promise<ClientDetail> {
  const [row] = await db
    .select()
    .from(client)
    .where(and(eq(client.id, clientId), eq(client.organizationId, staff.organizationId)))
  if (!row) throw new ClientError("NOT_FOUND")

  const [contacts, communications, opponents, [check], portalAccess] = await Promise.all([
    db
      .select()
      .from(clientContact)
      .where(eq(clientContact.clientId, row.id))
      .orderBy(asc(clientContact.createdAt)),
    db
      .select({ entry: clientCommunication, contactName: clientContact.name })
      .from(clientCommunication)
      .leftJoin(clientContact, eq(clientContact.id, clientCommunication.contactId))
      .where(eq(clientCommunication.clientId, row.id))
      .orderBy(desc(clientCommunication.occurredAt), desc(clientCommunication.createdAt)),
    db
      .select()
      .from(clientOpponent)
      .where(eq(clientOpponent.clientId, row.id))
      .orderBy(asc(clientOpponent.createdAt)),
    db
      .select()
      .from(clientConflictCheck)
      .where(eq(clientConflictCheck.clientId, row.id))
      .orderBy(desc(clientConflictCheck.createdAt))
      .limit(1),
    db
      .select()
      .from(clientPortalAccess)
      .where(eq(clientPortalAccess.clientId, row.id))
      .orderBy(asc(clientPortalAccess.createdAt)),
  ])
  await logView(db, staff, row)
  const invoicesUntil = await getInvoicesRetainedUntil(db, row.id)

  return {
    id: row.id,
    number: row.number,
    name: row.name,
    status: row.status,
    conflictStatus: row.conflictStatus,
    createdAt: row.createdAt.getTime(),
    endedOn: row.endedOn,
    // Whichever ends later; days compare correctly as text.
    retainedUntil:
      [getRetainedUntil(row.endedOn), invoicesUntil].filter((day) => day !== null).sort().at(-1) ??
      null,
    deletable: isDeletable(row) && (!invoicesUntil || invoicesUntil < getToday()),
    canManage: staff.canManage,
    data: toClientInput(row),
    contacts: contacts.map(({ id, name, role, email, phone, notes }) => ({
      id,
      name,
      role,
      email,
      phone,
      notes,
    })),
    communications: communications.map(({ entry, contactName }) => ({
      id: entry.id,
      channel: entry.channel,
      direction: entry.direction,
      occurredAt: entry.occurredAt.getTime(),
      subject: entry.subject,
      content: entry.content,
      contactName,
      authorName: entry.authorName,
      visibleToClient: entry.visibleToClient,
      readAt: entry.visibleToClient ? (entry.readAt?.getTime() ?? null) : null,
      canDelete:
        entry.channel !== "portal" &&
        (staff.canManage || entry.authorUserId === staff.userId),
    })),
    opponents: opponents.map(({ id, name, note }) => ({ id, name, note })),
    conflictCheck: check
      ? {
          id: check.id,
          status: check.status,
          matches: check.matches,
          searchedNames: check.searchedNames,
          checkedBy: check.checkedBy,
          checkedAt: check.createdAt.getTime(),
          note: check.note,
          decidedBy: check.decidedBy,
          decidedAt: check.decidedAt?.getTime() ?? null,
        }
      : null,
    portalAccess: portalAccess.map(({ id, email, expiresAt, acceptedAt }) => ({
      id,
      email,
      expiresAt: expiresAt.getTime(),
      acceptedAt: acceptedAt?.getTime() ?? null,
      expired: !acceptedAt && expiresAt < new Date(),
    })),
  }
}

/** The stored client in the shape of the form. */
export function toClientInput(row: typeof client.$inferSelect): ClientInput {
  return {
    type: row.type,
    salutation: row.salutation,
    firstName: row.firstName,
    lastName: row.lastName,
    companyName: row.companyName,
    birthDate: row.birthDate ?? "",
    registerNumber: row.registerNumber,
    taxId: row.taxId,
    email: row.email,
    phone: row.phone,
    street: row.street,
    postalCode: row.postalCode,
    city: row.city,
    country: row.country,
    notes: row.notes,
    responsibleUserId: row.responsibleUserId ?? "",
    privacyNoticeOn: row.privacyNoticeOn ?? "",
    emailConsentOn: row.emailConsentOn ?? "",
  }
}

export function updateClient(
  db: Pick<Database, "transaction">,
  staff: Staff,
  clientId: string,
  input: ClientInput
) {
  return db.transaction(async (tx) => {
    const current = await lockClient(tx, staff, clientId)
    const before = await takeSnapshot(tx, "client", current.id)
    // A colleague who has left may stay responsible until someone changes it.
    const keepsResponsible = input.responsibleUserId === (current.responsibleUserId ?? "")
    const columns = await toColumns(
      tx,
      staff,
      keepsResponsible ? { ...input, responsibleUserId: "" } : input
    )
    const [updated] = await tx
      .update(client)
      .set({
        ...columns,
        responsibleUserId: keepsResponsible
          ? current.responsibleUserId
          : columns.responsibleUserId,
      })
      .where(eq(client.id, current.id))
      .returning()
    await logAction(tx, staff, updated, "updated")
    if (updated.name !== current.name) await recordConflictCheck(tx, staff, updated)
    await saveVersion(tx, staff, "client", current.id, before)
  })
}

export function changeStatus(
  db: Database,
  staff: Staff,
  clientId: string,
  input: StatusInput
) {
  return db.transaction(async (tx) => {
    const current = await lockClient(tx, staff, clientId)
    const before = await takeSnapshot(tx, "client", current.id)
    if (input.status === "active") {
      if (current.status === "active") throw new ClientError("INVALID_STATUS")
      if (current.conflictStatus !== "clear") throw new ClientError("CONFLICT_OPEN")
    } else {
      if (current.status !== "active") throw new ClientError("INVALID_STATUS")
      if (input.endedOn > getToday()) throw new ClientError("INVALID_DATE")
      const [openCase] = await tx
        .select({ id: legalCase.id })
        .from(legalCase)
        .where(and(eq(legalCase.clientId, current.id), ne(legalCase.status, "closed")))
        .limit(1)
      if (openCase) throw new ClientError("OPEN_CASES")
    }
    await tx
      .update(client)
      .set({
        status: input.status,
        endedOn: input.status === "ended" ? input.endedOn : null,
      })
      .where(eq(client.id, current.id))
    await logAction(tx, staff, current, "status-changed")
    await saveVersion(tx, staff, "client", current.id, before)
    if (input.status === "active") {
      await runWorkflows(tx, staff, {
        trigger: "client-accepted",
        subjectId: current.id,
        clientId: current.id,
        caseId: null,
      })
    }
  })
}

/**
 * Deletes everything about the client for good, except the anonymous log. That
 * includes all versions, so the log entry is the only proof of the deletion.
 */
export async function deleteClient(db: Database, staff: Staff, clientId: string) {
  if (!staff.canManage) throw new ClientError("FORBIDDEN")
  await db.transaction(async (tx) => {
    const current = await lockClient(tx, staff, clientId)
    if (!isDeletable(current)) throw new ClientError("RETENTION_PERIOD")
    const invoicesUntil = await getInvoicesRetainedUntil(tx, current.id)
    if (invoicesUntil && invoicesUntil >= getToday()) throw new ClientError("RETAINED_INVOICES")
    const [openDeadline] = await tx
      .select({ id: task.id })
      .from(task)
      .where(
        and(eq(task.clientId, current.id), eq(task.kind, "deadline"), eq(task.status, "open"))
      )
      .limit(1)
    if (openDeadline) throw new ClientError("OPEN_DEADLINES")
    const access = await tx
      .select({ userId: clientPortalAccess.userId, email: clientPortalAccess.email })
      .from(clientPortalAccess)
      .where(eq(clientPortalAccess.clientId, current.id))
    const userIds = access.flatMap(({ userId }) => userId ?? [])

    await discardFiles(tx, { clientId: current.id })
    await logAction(tx, staff, current, "deleted")
    await tx.delete(client).where(eq(client.id, current.id))
    await forgetInConflictChecks(tx, current.id)
    // Portal users appear in the log by name.
    if (userIds.length) {
      await tx
        .update(clientAuditLog)
        .set({ userName: "Mandant", userId: null })
        .where(
          and(eq(clientAuditLog.clientId, current.id), inArray(clientAuditLog.userId, userIds))
        )
    }
    await deleteUnusedAccounts(tx, userIds)
  })
  await emptyTrash(db)
}

export async function getActivity(
  db: Database,
  staff: Staff,
  clientId: string
): Promise<Activity> {
  if (!staff.canManage) throw new ClientError("FORBIDDEN")
  const rows = await db
    .select()
    .from(clientAuditLog)
    .where(
      and(
        eq(clientAuditLog.clientId, clientId),
        eq(clientAuditLog.organizationId, staff.organizationId)
      )
    )
    .orderBy(desc(clientAuditLog.createdAt))
    .limit(200)
  return rows.map(({ id, action, userName, createdAt }) => ({
    id,
    action,
    userName,
    createdAt: createdAt.getTime(),
  }))
}
