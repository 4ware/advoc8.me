import { and, asc, desc, eq, inArray, isNotNull, or } from "drizzle-orm"
import { lockClient, logAction, type Staff } from "@/features/clients/lib/client-access"
import { ClientError } from "@/features/clients/lib/client-error"
import { describeClientData, describeCommunication } from "@/features/clients/lib/client-export"
import { toClientInput } from "@/features/clients/lib/client-service"
import { getToday } from "@/features/clients/lib/retention"
import type { DataExport } from "@/features/clients/types/client"
import {
  deleteUnusedAccounts,
  findPortalInvitation,
  portalInvitationUrl,
} from "@/features/portal/lib/portal-access"
import { sendMessageNotices, sendPortalInvitation } from "@/features/portal/lib/portal-emails"
import type {
  PortalAcceptValues,
  PortalClient,
  PortalMessageValues,
} from "@/features/portal/types/portal"
import { listSharedDocuments, readSharedFile } from "@/features/documents/lib/document-service"
import type { Database } from "@/lib/db"
import {
  client,
  clientCommunication,
  clientPortalAccess,
  member,
  organization,
  user,
} from "@/lib/db/schema"

/** Database plus what is needed to build the links in emails. */
export type PortalContext = { db: Database; secret: string; baseURL: string }
export type PortalUser = { userId: string; name: string; email: string }

/** The email says 14 days. */
const INVITATION_LIFETIME_MS = 14 * 24 * 60 * 60 * 1000

async function emailInvitation(
  { db, secret, baseURL }: PortalContext,
  staff: Staff,
  access: { id: string; email: string; expiresAt: Date }
) {
  const [{ name }] = await db
    .select({ name: organization.name })
    .from(organization)
    .where(eq(organization.id, staff.organizationId))
  await sendPortalInvitation({
    access,
    organizationName: name,
    url: portalInvitationUrl(baseURL, secret, access.id),
  })
}

export async function inviteToPortal(
  context: PortalContext,
  staff: Staff,
  clientId: string,
  email: string
) {
  const access = await context.db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const [created] = await tx
      .insert(clientPortalAccess)
      .values({
        clientId: target.id,
        // Better Auth stores addresses in lower case too.
        email: email.toLowerCase(),
        expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS),
      })
      .onConflictDoNothing()
      .returning()
    if (!created) throw new ClientError("ALREADY_INVITED")
    await logAction(tx, staff, target, "portal-invited")
    return created
  })
  try {
    await emailInvitation(context, staff, access)
  } catch (error) {
    // Without the email nobody can accept, so it can simply be tried again.
    await context.db.delete(clientPortalAccess).where(eq(clientPortalAccess.id, access.id))
    throw error
  }
}

export async function resendPortalInvitation(
  context: PortalContext,
  staff: Staff,
  clientId: string,
  accessId: string
) {
  const access = await context.db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const scope = and(
      eq(clientPortalAccess.id, accessId),
      eq(clientPortalAccess.clientId, target.id)
    )
    const [current] = await tx.select().from(clientPortalAccess).where(scope)
    if (!current || current.acceptedAt) throw new ClientError("NOT_FOUND")
    const [extended] = await tx
      .update(clientPortalAccess)
      .set({ expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS) })
      .where(scope)
      .returning()
    await logAction(tx, staff, target, "portal-invited")
    return extended
  })
  await emailInvitation(context, staff, access)
}

/** Withdraws an invitation or ends the access at once. */
export function revokePortalAccess(
  db: Database,
  staff: Staff,
  clientId: string,
  accessId: string
) {
  return db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const [revoked] = await tx
      .delete(clientPortalAccess)
      .where(
        and(eq(clientPortalAccess.id, accessId), eq(clientPortalAccess.clientId, target.id))
      )
      .returning({ userId: clientPortalAccess.userId })
    if (!revoked) throw new ClientError("NOT_FOUND")
    await logAction(tx, staff, target, "portal-revoked")
    if (revoked.userId) await deleteUnusedAccounts(tx, [revoked.userId])
  })
}

/** Connects the invited person's account with the client. */
export async function acceptPortalInvitation(
  { db, secret }: Pick<PortalContext, "db" | "secret">,
  portalUser: PortalUser,
  { accessId, token }: PortalAcceptValues
) {
  const invitation = await findPortalInvitation(db, secret, accessId, token)
  if (!invitation || invitation.email !== portalUser.email.toLowerCase()) {
    throw new ClientError("INVITATION_INVALID")
  }
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(clientPortalAccess)
      .set({ userId: portalUser.userId, acceptedAt: new Date() })
      .where(eq(clientPortalAccess.id, invitation.id))
      .returning({ id: clientPortalAccess.id })
    if (!updated.length) throw new ClientError("INVITATION_INVALID")
    const [target] = await tx.select().from(client).where(eq(client.id, invitation.clientId))
    await logAction(tx, portalUser, target, "portal-joined")
  })
}

/** The clients a portal user may see, optionally just one of them. */
function findPortalClients(db: Database, portalUser: PortalUser, clientId?: string) {
  return db
    .select({ client, organizationName: organization.name, responsible: user.name })
    .from(clientPortalAccess)
    .innerJoin(client, eq(client.id, clientPortalAccess.clientId))
    .innerJoin(organization, eq(organization.id, client.organizationId))
    .leftJoin(user, eq(user.id, client.responsibleUserId))
    .where(
      and(
        eq(clientPortalAccess.userId, portalUser.userId),
        isNotNull(clientPortalAccess.acceptedAt),
        clientId ? eq(client.id, clientId) : undefined
      )
    )
    .orderBy(asc(organization.name), asc(client.number))
}

async function findPortalClient(db: Database, portalUser: PortalUser, clientId: string) {
  const [row] = await findPortalClients(db, portalUser, clientId)
  if (!row) throw new ClientError("NOT_FOUND")
  return row
}

const findVisibleCommunications = (db: Database, clientIds: string[]) =>
  db
    .select()
    .from(clientCommunication)
    .where(
      and(
        inArray(clientCommunication.clientId, clientIds),
        eq(clientCommunication.visibleToClient, true)
      )
    )
    .orderBy(desc(clientCommunication.occurredAt), desc(clientCommunication.createdAt))

export async function getPortal(db: Database, portalUser: PortalUser): Promise<PortalClient[]> {
  const rows = await findPortalClients(db, portalUser)
  if (!rows.length) return []
  const clientIds = rows.map((row) => row.client.id)
  const [communications, documents] = await Promise.all([
    findVisibleCommunications(db, clientIds),
    listSharedDocuments(db, clientIds),
  ])
  return rows.map(({ client: row, organizationName, responsible }) => ({
    clientId: row.id,
    organizationName,
    number: row.number,
    name: row.name,
    responsible,
    email: row.email,
    phone: row.phone,
    address: [row.street, `${row.postalCode} ${row.city}`.trim(), row.country]
      .filter(Boolean)
      .join(", "),
    documents: documents
      .filter((entry) => entry.clientId === row.id)
      .map(({ document }) => document),
    communications: communications
      .filter((entry) => entry.clientId === row.id)
      .map((entry) => ({
        id: entry.id,
        channel: entry.channel,
        direction: entry.direction,
        occurredAt: entry.occurredAt.getTime(),
        subject: entry.subject,
        content: entry.content,
        authorName: entry.authorName,
      })),
  }))
}

/** The client's message lands in the Kanzlei's communication history. */
export async function sendPortalMessage(
  { db, baseURL }: Pick<PortalContext, "db" | "baseURL">,
  portalUser: PortalUser,
  clientId: string,
  { subject, content }: PortalMessageValues
) {
  const { client: target } = await findPortalClient(db, portalUser, clientId)
  const messageId = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(clientCommunication)
      .values({
        clientId: target.id,
        authorUserId: portalUser.userId,
        authorName: portalUser.name,
        channel: "portal",
        direction: "inbound",
        occurredAt: new Date(),
        subject,
        content,
        visibleToClient: true,
      })
      .returning({ id: clientCommunication.id })
    await logAction(tx, portalUser, target, "communication-added")
    return created.id
  })

  // The responsible colleague, or the owner if there is none (any more).
  const staff = await db
    .select({ userId: user.id, email: user.email, role: member.role })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(
      and(
        eq(member.organizationId, target.organizationId),
        or(eq(member.role, "owner"), eq(user.id, target.responsibleUserId ?? ""))
      )
    )
  const responsible = staff.filter(({ userId }) => userId === target.responsibleUserId)
  await sendMessageNotices({
    messageId,
    recipients: responsible.length ? responsible : staff,
    sender: target.name,
    url: new URL(`/clients/${target.id}?tab=history`, baseURL).toString(),
  })
}

/** Tells the client's portal users about an entry they can now read. */
export async function notifyPortalUsers(
  { db, baseURL }: Pick<PortalContext, "db" | "baseURL">,
  staff: Staff,
  clientId: string,
  messageId: string,
  kind: "message" | "document" = "message"
) {
  const [recipients, [{ name }]] = await Promise.all([
    db
      .select({ userId: user.id, email: user.email })
      .from(clientPortalAccess)
      .innerJoin(user, eq(user.id, clientPortalAccess.userId))
      .where(
        and(eq(clientPortalAccess.clientId, clientId), isNotNull(clientPortalAccess.acceptedAt))
      ),
    db
      .select({ name: organization.name })
      .from(organization)
      .where(eq(organization.id, staff.organizationId)),
  ])
  await sendMessageNotices({
    messageId,
    recipients,
    sender: name,
    kind,
    url: new URL("/portal", baseURL).toString(),
  })
}

/** A document the Kanzlei has shared with this client. */
export async function readPortalDocument(
  db: Database,
  portalUser: PortalUser,
  clientId: string,
  documentId: string
) {
  const { client: target } = await findPortalClient(db, portalUser, clientId)
  const file = await readSharedFile(db, target.id, documentId)
  if (!file) throw new ClientError("NOT_FOUND")
  await logAction(db, portalUser, target, "document-read-by-client")
  return file
}

/** Everything the client can see, to keep. Internal notes need a request. */
export async function exportPortalClient(
  db: Database,
  portalUser: PortalUser,
  clientId: string
): Promise<DataExport> {
  const { client: row, organizationName } = await findPortalClient(db, portalUser, clientId)
  const communications = await findVisibleCommunications(db, [row.id])
  await logAction(db, portalUser, row, "exported-by-client")
  return {
    fileName: `meine-daten-${row.number}.json`,
    data: {
      "Stand vom": getToday(),
      Kanzlei: organizationName,
      Mandantennummer: row.number,
      Stammdaten: describeClientData(toClientInput(row)),
      Dokumente: (await listSharedDocuments(db, [row.id])).map(({ document }) => ({
        Bezeichnung: document.title,
        Datei: document.fileName,
        "Freigegeben am": new Date(document.sharedAt).toISOString(),
      })),
      Kommunikation: communications.map((entry) =>
        describeCommunication({ ...entry, occurredAt: entry.occurredAt.getTime() })
      ),
    },
  }
}
