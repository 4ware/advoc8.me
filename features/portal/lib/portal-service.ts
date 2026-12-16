import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm"
import { listSharedInvoices } from "@/features/billing/lib/invoice-service"
import { invoiceKindLabels } from "@/features/billing/types/billing"
import { caseStatusLabels } from "@/features/cases/types/case"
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
import { sendPortalInvitation } from "@/features/portal/lib/portal-emails"
import { notifyStaff } from "@/features/portal/lib/portal-notices"
import type {
  PortalAcceptValues,
  PortalClient,
  PortalMessageValues,
  PortalUploadValues,
} from "@/features/portal/types/portal"
import {
  listSharedDocuments,
  readSharedFile,
  uploadDocument,
} from "@/features/documents/lib/document-service"
import {
  describeIntakes,
  getPortalIntake,
  submitIntake,
} from "@/features/intake/lib/intake-service"
import type { IntakeData } from "@/features/intake/types/intake"
import type { Database } from "@/lib/db"
import {
  client,
  clientCommunication,
  clientPortalAccess,
  legalCase,
  organization,
  user,
} from "@/lib/db/schema"
import { formatMoney } from "@/lib/money"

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
    .select({ entry: clientCommunication, isUnread: sql<boolean>`(${isUnread})` })
    .from(clientCommunication)
    .where(
      and(
        inArray(clientCommunication.clientId, clientIds),
        eq(clientCommunication.visibleToClient, true)
      )
    )
    .orderBy(desc(clientCommunication.occurredAt), desc(clientCommunication.createdAt))

/** What is new to the client: entries of the Kanzlei nobody has opened here yet. */
const isUnread = and(
  isNull(clientCommunication.readAt),
  or(ne(clientCommunication.channel, "portal"), eq(clientCommunication.direction, "outbound"))
)

/** Released cases only, with what the Kanzlei wrote for the client. */
async function listReleasedCases(db: Database, clientIds: string[]) {
  const rows = await db
    .select({ row: legalCase, responsible: user.name })
    .from(legalCase)
    .leftJoin(user, eq(user.id, legalCase.responsibleUserId))
    .where(and(inArray(legalCase.clientId, clientIds), eq(legalCase.visibleToClient, true)))
    .orderBy(desc(legalCase.year), desc(legalCase.number))
  return rows.map(({ row, responsible }) => ({
    clientId: row.clientId,
    item: {
      id: row.id,
      reference: row.reference,
      title: row.title,
      area: row.area,
      status: row.status,
      responsible,
      openedOn: row.openedOn,
      closedOn: row.closedOn,
      note: row.clientNote,
      noteAt: row.clientNoteAt?.getTime() ?? null,
    },
  }))
}

export async function getPortal(db: Database, portalUser: PortalUser): Promise<PortalClient[]> {
  const rows = await findPortalClients(db, portalUser)
  if (!rows.length) return []
  const clientIds = rows.map((row) => row.client.id)
  const [communications, documents, cases, invoices, intakes] = await Promise.all([
    findVisibleCommunications(db, clientIds),
    listSharedDocuments(db, clientIds),
    listReleasedCases(db, clientIds),
    listSharedInvoices(db, clientIds),
    Promise.all(rows.map((row) => getPortalIntake(db, row.client))),
  ])
  const invoiceFiles = new Set(invoices.map(({ invoice }) => invoice.file.id))
  return rows.map(({ client: row, organizationName, responsible }, index) => ({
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
    cases: cases.filter(({ clientId }) => clientId === row.id).map(({ item }) => item),
    // Invoices have their own list.
    documents: documents
      .filter(({ clientId, document }) => clientId === row.id && !invoiceFiles.has(document.id))
      .map(({ document }) => document),
    invoices: invoices
      .filter(({ clientId }) => clientId === row.id)
      .map(({ invoice }) => invoice),
    intake: intakes[index],
    communications: communications
      .filter(({ entry }) => entry.clientId === row.id)
      .map(({ entry, isUnread }) => ({
        id: entry.id,
        channel: entry.channel,
        direction: entry.direction,
        occurredAt: entry.occurredAt.getTime(),
        subject: entry.subject,
        content: entry.content,
        authorName: entry.authorName,
        isUnread,
      })),
  }))
}

/** Only the given entries: another one may have arrived in the meantime. */
export async function markPortalRead(
  db: Database,
  portalUser: PortalUser,
  clientId: string,
  ids: string[]
) {
  const { client: target } = await findPortalClient(db, portalUser, clientId)
  await db
    .update(clientCommunication)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(clientCommunication.clientId, target.id),
        eq(clientCommunication.visibleToClient, true),
        inArray(clientCommunication.id, ids),
        isUnread
      )
    )
}

/** Portal users act within the Kanzlei of their client, without any rights there. */
const asActor = (portalUser: PortalUser, target: typeof client.$inferSelect): Staff => ({
  userId: portalUser.userId,
  name: portalUser.name,
  organizationId: target.organizationId,
  canManage: false,
})

export async function submitPortalIntake(
  { db, baseURL }: Pick<PortalContext, "db" | "baseURL">,
  portalUser: PortalUser,
  clientId: string,
  data: IntakeData
) {
  const { client: target } = await findPortalClient(db, portalUser, clientId)
  await submitIntake({ db, baseURL }, asActor(portalUser, target), target.id, data)
}

const HOUR_MS = 60 * 60 * 1000

/** The file becomes a document of the client, who keeps seeing this version. */
export async function uploadPortalDocument(
  { db, baseURL }: Pick<PortalContext, "db" | "baseURL">,
  portalUser: PortalUser,
  clientId: string,
  { file, title, caseId }: PortalUploadValues
) {
  const { client: target } = await findPortalClient(db, portalUser, clientId)
  if (caseId) {
    const cases = await listReleasedCases(db, [target.id])
    const chosen = cases.find(({ item }) => item.id === caseId)
    if (!chosen || chosen.item.status === "closed") throw new ClientError("INVALID_REFERENCE")
  }
  const saved = await uploadDocument(db, asActor(portalUser, target), {
    file,
    title,
    category: "other",
    clientId: target.id,
    caseId,
    fromClient: true,
  })
  // Several files arrive one by one; one email per hour is enough.
  await notifyStaff({ db, baseURL }, target, {
    kind: "upload",
    noticeId: `upload/${target.id}/${Math.floor(Date.now() / HOUR_MS)}`,
    tab: "documents",
  })
  return { id: saved.id }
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

  await notifyStaff({ db, baseURL }, target, {
    kind: "message",
    noticeId: messageId,
    tab: "history",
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
  const [communications, cases, invoices] = await Promise.all([
    findVisibleCommunications(db, [row.id]),
    listReleasedCases(db, [row.id]),
    listSharedInvoices(db, [row.id]),
  ])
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
      Akten: cases.map(({ item }) => ({
        Aktenzeichen: item.reference,
        Bezeichnung: item.title,
        Status: caseStatusLabels[item.status],
        Stand: item.note,
      })),
      Rechnungen: invoices.map(({ invoice }) => ({
        Nummer: invoice.number,
        Art: invoiceKindLabels[invoice.kind],
        Datum: invoice.issuedOn,
        "Fällig am": invoice.dueOn,
        "Zu zahlen": formatMoney(invoice.due),
        Offen: formatMoney(invoice.open),
      })),
      Mandatsaufnahmen: await describeIntakes(db, row.id),
      Kommunikation: communications.map(({ entry }) =>
        describeCommunication({ ...entry, occurredAt: entry.occurredAt.getTime() })
      ),
    },
  }
}
