import { and, count, desc, eq, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm"
import { lockCase, logCase } from "@/features/cases/lib/case-access"
import type { CaseLogAction } from "@/features/cases/types/case"
import { logAction, logView, type Staff, type Transaction } from "@/features/clients/lib/client-access"
import type { AuditAction } from "@/features/clients/types/client"
import { DocumentError } from "@/features/documents/lib/document-error"
import {
  discardFiles,
  emptyTrash,
  keepFile,
  withStoredFile,
} from "@/features/documents/lib/document-files"
import { detectFileType, toFileName } from "@/features/documents/lib/file-type"
import { toPlainText } from "@/features/documents/lib/markup"
import { findPlaceholders } from "@/features/documents/lib/placeholders"
import { renderDocument } from "@/features/documents/lib/render-document"
import { getSearchTerms, MATCH_END, MATCH_START } from "@/features/documents/lib/search-terms"
import {
  DOCUMENT_LIST_LIMIT,
  documentCategoryLabels,
  fileTypes,
  MAX_FILE_BYTES,
  MAX_TEXT_LENGTH,
  type DocumentDetail,
  type DocumentInput,
  type DocumentQuery,
  type GeneratedFormat,
  type GenerateValues,
  type GenerateVersionValues,
  type ShareValues,
  type UploadValues,
  type UploadVersionValues,
} from "@/features/documents/types/document"
import { notifyPortalUsers } from "@/features/portal/lib/portal-notices"
import { takeSnapshot } from "@/features/versions/lib/snapshot"
import { saveVersion } from "@/features/versions/lib/version-service"
import { runWorkflows } from "@/features/workflows/lib/run-workflows"
import type { Database } from "@/lib/db"
import {
  client,
  document,
  documentAnalysis,
  documentVersion,
  invoice,
  legalCase,
  organization,
} from "@/lib/db/schema"
import { getStorage } from "@/lib/storage"

const isCurrent = and(
  eq(documentVersion.documentId, document.id),
  eq(documentVersion.number, document.currentVersion)
)

const contains = (column: SQL | typeof document.title, term: string) =>
  // Terms consist of letters and digits only, nothing to escape.
  sql`${column} ilike ${`%${term}%`}`

/**
 * Each term has to appear in the title, file name, client or text, as a word in any
 * inflection or as part of one. Searches the current versions only.
 */
export async function listDocuments(
  db: Database,
  staff: Staff,
  { search = "", clientId, caseId, availableFor, category }: DocumentQuery
) {
  const terms = getSearchTerms(search)
  // Any of the words: some may only be in the title or inside another word.
  const query = sql`to_tsquery('german', ${terms.map((term) => `${term}:*`).join(" | ")})`
  const inKanzlei = eq(document.organizationId, staff.organizationId)
  const scope = and(
    inKanzlei,
    clientId ? eq(document.clientId, clientId) : undefined,
    caseId ? eq(document.caseId, caseId) : undefined,
    availableFor
      ? and(
          isNull(document.caseId),
          or(
            isNull(document.clientId),
            inArray(
              document.clientId,
              db
                .select({ id: legalCase.clientId })
                .from(legalCase)
                .where(eq(legalCase.id, availableFor))
            )
          )
        )
      : undefined
  )
  const where = and(
    scope,
    category ? eq(document.category, category) : undefined,
    // Punctuation alone finds nothing instead of everything.
    search.trim() && !terms.length ? sql`false` : undefined,
    ...terms.map(
      (term) => sql`(
        ${contains(document.title, term)}
        or ${documentVersion.fileName} ilike ${`%${term}%`}
        or ${client.name} ilike ${`%${term}%`}
        or ${documentVersion.search} @@ to_tsquery('german', ${`${term}:*`})
        or ${documentVersion.text} ilike ${`%${term}%`}
      )`
    )
  )
  const first = terms[0] ?? ""
  const position = sql`coalesce(${sql.join(
    [
      ...terms.map((term) => sql`nullif(position(${term} in lower(${documentVersion.text})), 0)`),
      sql`0`,
    ],
    sql`, `
  )})`
  const headlineOptions = `StartSel="${MATCH_START}", StopSel="${MATCH_END}", MaxWords=30, MinWords=15`
  const snippet = terms.length
    ? sql<string | null>`case
        when ${documentVersion.search} @@ ${query} then ts_headline('german', ${documentVersion.text}, ${query},
          ${headlineOptions})
        when ${position} > 0 then substring(${documentVersion.text} from greatest(${position} - 80, 1) for 220)
      end`
    : sql<string | null>`null`

  const [rows, [{ total }], unread] = await Promise.all([
    db.select({
      id: document.id,
      title: document.title,
      category: document.category,
      clientId: sql<string>`coalesce(${document.clientId}, '')`,
      clientName: client.name,
      caseId: sql<string>`coalesce(${document.caseId}, '')`,
      caseReference: legalCase.reference,
      currentVersion: document.currentVersion,
      sharedVersion: document.sharedVersion,
      fromClient: document.fromClient,
      isNew: sql<boolean>`(${document.fromClient} and ${document.seenAt} is null)`,
      updatedAt: document.updatedAt,
      updatedBy: documentVersion.createdBy,
      fileName: documentVersion.fileName,
      fileType: documentVersion.fileType,
      size: documentVersion.size,
      textStatus: documentVersion.textStatus,
      snippet,
    })
      .from(document)
      .innerJoin(documentVersion, isCurrent)
      .leftJoin(client, eq(client.id, document.clientId))
      .leftJoin(legalCase, eq(legalCase.id, document.caseId))
      .where(where)
      .orderBy(
        ...(terms.length
          ? [
              desc(sql`${contains(document.title, first)}`),
              desc(sql`ts_rank(${documentVersion.search}, ${query})`),
            ]
          : []),
        desc(document.updatedAt)
      )
      .limit(DOCUMENT_LIST_LIMIT),
    db.select({ total: count() })
      .from(document)
      .innerJoin(documentVersion, isCurrent)
      .leftJoin(client, eq(client.id, document.clientId))
      .where(where),
    db.select({
      id: document.id,
      version: documentVersion.number,
      fileType: documentVersion.fileType,
    })
      .from(document)
      .innerJoin(documentVersion, isCurrent)
      .where(
        and(
          scope,
          eq(documentVersion.textStatus, "pending")
        )
      )
      .orderBy(desc(document.updatedAt))
      .limit(DOCUMENT_LIST_LIMIT),
  ])
  return {
    documents: rows.map((row) => ({ ...row, updatedAt: row.updatedAt.getTime() })),
    total,
    unread,
  }
}

export async function getDocument(
  db: Database,
  staff: Staff,
  documentId: string
): Promise<DocumentDetail> {
  const [row] = await db
    .select({ document, client, caseReference: legalCase.reference })
    .from(document)
    .leftJoin(client, eq(client.id, document.clientId))
    .leftJoin(legalCase, eq(legalCase.id, document.caseId))
    .where(and(eq(document.id, documentId), eq(document.organizationId, staff.organizationId)))
  if (!row) throw new DocumentError("NOT_FOUND")
  const versions = await db
    .select({
      number: documentVersion.number,
      fileName: documentVersion.fileName,
      fileType: documentVersion.fileType,
      size: documentVersion.size,
      textStatus: documentVersion.textStatus,
      note: documentVersion.note,
      createdBy: documentVersion.createdBy,
      createdAt: documentVersion.createdAt,
      source: documentVersion.source,
    })
    .from(documentVersion)
    .where(eq(documentVersion.documentId, documentId))
    .orderBy(desc(documentVersion.number))
  if (row.client) await logView(db, staff, row.client)
  if (row.document.fromClient && !row.document.seenAt) {
    await db.update(document).set({ seenAt: new Date() }).where(eq(document.id, documentId))
  }
  return {
    id: row.document.id,
    title: row.document.title,
    category: row.document.category,
    clientId: row.document.clientId ?? "",
    clientName: row.client?.name ?? null,
    caseId: row.document.caseId ?? "",
    caseReference: row.caseReference,
    currentVersion: row.document.currentVersion,
    sharedVersion: row.document.sharedVersion,
    sharedAt: row.document.sharedAt?.getTime() ?? null,
    sharedBy: row.document.sharedBy,
    fromClient: row.document.fromClient,
    canDelete: staff.canManage,
    versions: versions.map((version) => ({
      number: version.number,
      fileName: version.fileName,
      fileType: version.fileType,
      size: version.size,
      textStatus: version.textStatus,
      note: version.note,
      createdBy: version.createdBy,
      createdAt: version.createdAt.getTime(),
    })),
    source: versions[0].source,
  }
}

/** For a form that starts from a document of the Kanzlei. */
export async function findDocumentTitle(db: Database, organizationId: string, documentId: string) {
  const [row] = await db
    .select({ title: document.title })
    .from(document)
    .where(and(eq(document.id, documentId), eq(document.organizationId, organizationId)))
  return row?.title ?? null
}

async function findClient(tx: Transaction, staff: Staff, clientId: string) {
  const [row] = await tx
    .select()
    .from(client)
    .where(and(eq(client.id, clientId), eq(client.organizationId, staff.organizationId)))
    // Clients are always locked before their cases, so nobody waits in a circle.
    .for("key share")
  if (!row) throw new DocumentError("INVALID_REFERENCE")
  return row
}

async function lockDocument(tx: Transaction, staff: Staff, documentId: string) {
  const [row] = await tx
    .select()
    .from(document)
    .where(and(eq(document.id, documentId), eq(document.organizationId, staff.organizationId)))
    .for("update")
  if (!row) throw new DocumentError("NOT_FOUND")
  return row
}

/** Issued invoices have to stay as they are, where they are. */
async function refuseInvoice(tx: Transaction, documentId: string) {
  const [row] = await tx
    .select({ id: invoice.id })
    .from(invoice)
    .where(eq(invoice.documentId, documentId))
  if (row) throw new DocumentError("IS_INVOICE")
}

type Place = { clientId: string | null; caseId: string | null }

async function checkPlace(tx: Transaction, staff: Staff, { clientId, caseId }: Place) {
  if (clientId) await findClient(tx, staff, clientId)
  if (caseId && (await lockCase(tx, staff, caseId))?.clientId !== clientId) {
    throw new DocumentError("INVALID_REFERENCE")
  }
}

const caseActions = {
  "document-added": "document-added",
  "document-changed": "document-changed",
  "document-shared": "document-shared",
  "document-unshared": "document-unshared",
  "document-deleted": "document-removed",
} as const satisfies Partial<Record<AuditAction, CaseLogAction>>

/**
 * Documents belong to the client's record, so its log covers them. The history
 * of a case also names them, because it is deleted together with the client.
 */
async function logDocument(
  tx: Transaction,
  staff: Staff,
  { clientId, caseId, title }: Place & { title: string },
  action: keyof typeof caseActions,
  detail = ""
) {
  if (clientId) await logAction(tx, staff, await findClient(tx, staff, clientId), action)
  if (caseId) {
    await logCase(
      tx,
      caseId,
      staff.name,
      caseActions[action],
      detail ? `${title}, ${detail}` : title
    )
  }
}

type NewVersion = Pick<
  typeof documentVersion.$inferInsert,
  "fileName" | "fileType" | "size" | "source" | "text" | "textStatus" | "note"
> & { data: Uint8Array<ArrayBuffer> }

async function readUpload(file: File): Promise<NewVersion> {
  if (file.size > MAX_FILE_BYTES) throw new DocumentError("FILE_TOO_LARGE")
  const data = new Uint8Array(await file.arrayBuffer())
  const fileType = detectFileType(file.name, data)
  if (!fileType) throw new DocumentError("UNSUPPORTED_FILE")
  const dot = file.name.lastIndexOf(".")
  const fileName = toFileName(file.name.slice(0, dot), file.name.slice(dot + 1).toLowerCase())
  return { data, fileName, fileType, size: data.length }
}

async function writeVersion(
  db: Database,
  staff: Staff,
  { title, content, format }: { title: string; content: string; format: GeneratedFormat }
): Promise<NewVersion> {
  if (findPlaceholders(content).length) throw new DocumentError("PLACEHOLDERS_LEFT")
  const [{ organizationName }] = await db
    .select({ organizationName: organization.name })
    .from(organization)
    .where(eq(organization.id, staff.organizationId))
  const data = await renderDocument(format, { title, organizationName, content })
  return {
    data,
    fileName: toFileName(title, format),
    fileType:
      format === "pdf"
        ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    size: data.length,
    source: { content, format },
    text: toPlainText(content),
    textStatus: "done",
  }
}

/** `fromClient`: uploaded in the portal, where the client keeps seeing it. */
type NewDocument = DocumentInput & { fromClient?: boolean }

export function createDocument(
  db: Database,
  staff: Staff,
  { title, category, fromClient = false, ...input }: NewDocument,
  { data, ...version }: NewVersion,
  /** Runs in the same transaction; if it throws, nothing is saved. */
  afterSave?: (tx: Transaction, documentId: string) => Promise<void>
) {
  const place = { clientId: input.clientId || null, caseId: input.caseId || null }
  return withStoredFile(db, staff.organizationId, data, (fileKey) =>
    db.transaction(async (tx) => {
      await checkPlace(tx, staff, place)
      const [created] = await tx
        .insert(document)
        .values({
          organizationId: staff.organizationId,
          ...place,
          title,
          category,
          ...(fromClient
            ? { fromClient, sharedVersion: 1, sharedAt: new Date(), sharedBy: staff.name }
            : {}),
        })
        .returning({ id: document.id })
      await tx
        .insert(documentVersion)
        .values({ ...version, documentId: created.id, number: 1, fileKey, createdBy: staff.name })
      await keepFile(tx, fileKey)
      await logDocument(tx, staff, { ...place, title }, "document-added")
      await saveVersion(tx, staff, "document", created.id, null)
      const event = { subjectId: created.id, ...place }
      if (fromClient) await runWorkflows(tx, staff, { trigger: "client-upload", ...event })
      await runWorkflows(tx, staff, { trigger: "document-filed", ...event, category })
      await afterSave?.(tx, created.id)
      return { id: created.id, version: 1, fileType: version.fileType }
    })
  )
}

function addVersion(
  db: Database,
  staff: Staff,
  documentId: string,
  { data, ...version }: NewVersion
) {
  return withStoredFile(db, staff.organizationId, data, (fileKey) =>
    db.transaction(async (tx) => {
      const current = await lockDocument(tx, staff, documentId)
      const before = await takeSnapshot(tx, "document", documentId)
      await refuseInvoice(tx, documentId)
      const number = current.currentVersion + 1
      await tx
        .insert(documentVersion)
        .values({ ...version, documentId, number, fileKey, createdBy: staff.name })
      await keepFile(tx, fileKey)
      await tx
        .update(document)
        .set({ currentVersion: number, updatedAt: new Date() })
        .where(eq(document.id, documentId))
      await logDocument(tx, staff, current, "document-changed", `Version ${number}`)
      await saveVersion(tx, staff, "document", documentId, before)
      return { id: documentId, version: number, fileType: version.fileType }
    })
  )
}

/** Fails early, before a file is read or created for nothing. */
async function findDocument(db: Database, staff: Staff, documentId: string) {
  const [row] = await db
    .select()
    .from(document)
    .where(and(eq(document.id, documentId), eq(document.organizationId, staff.organizationId)))
  if (!row) throw new DocumentError("NOT_FOUND")
  return row
}

export const uploadDocument = async (
  db: Database,
  staff: Staff,
  { file, ...input }: UploadValues & NewDocument
) => createDocument(db, staff, input, await readUpload(file))

export const generateDocument = async (
  db: Database,
  staff: Staff,
  { content, format, ...input }: GenerateValues
) =>
  createDocument(
    db,
    staff,
    input,
    await writeVersion(db, staff, { title: input.title, content, format })
  )

export async function uploadVersion(
  db: Database,
  staff: Staff,
  documentId: string,
  { file, note }: UploadVersionValues
) {
  await findDocument(db, staff, documentId)
  return addVersion(db, staff, documentId, { ...(await readUpload(file)), note })
}

export async function generateVersion(
  db: Database,
  staff: Staff,
  documentId: string,
  { note, ...values }: GenerateVersionValues
) {
  const { title } = await findDocument(db, staff, documentId)
  const version = await writeVersion(db, staff, { title, ...values })
  return addVersion(db, staff, documentId, { ...version, note })
}

async function findVersion(db: Database, staff: Staff, documentId: string, number: number) {
  await findDocument(db, staff, documentId)
  const [row] = await db
    .select()
    .from(documentVersion)
    .where(and(eq(documentVersion.documentId, documentId), eq(documentVersion.number, number)))
  if (!row) throw new DocumentError("NOT_FOUND")
  return row
}

/** Puts an old version on top as a new one, so nothing in between is lost. */
export async function restoreVersion(
  db: Database,
  staff: Staff,
  documentId: string,
  number: number
) {
  const { fileKey, fileName, fileType, size, source, text, textStatus } = await findVersion(
    db,
    staff,
    documentId,
    number
  )
  return addVersion(db, staff, documentId, {
    data: new Uint8Array(await getStorage().get(fileKey)),
    fileName,
    fileType,
    size,
    source,
    text,
    textStatus,
    note: `Version ${number} wiederhergestellt`,
  })
}

export async function readFile(
  db: Database,
  staff: Staff,
  documentId: string,
  number: number
) {
  const { fileKey } = await findVersion(db, staff, documentId, number)
  return getStorage().get(fileKey)
}

export async function getText(db: Database, staff: Staff, documentId: string, number: number) {
  const { text } = await findVersion(db, staff, documentId, number)
  return { text }
}

/** Saves the text that the browser has read from the file, for the search. */
export async function saveText(
  db: Database,
  staff: Staff,
  documentId: string,
  number: number,
  recognized: string
) {
  const version = await findVersion(db, staff, documentId, number)
  // Postgres can't store this character.
  const text = recognized.replaceAll("\0", "").trim()
  await db
    .update(documentVersion)
    .set({
      text: text.slice(0, MAX_TEXT_LENGTH),
      textStatus: !text ? "empty" : text.length > MAX_TEXT_LENGTH ? "partial" : "done",
    })
    // The text of documents written here is known and stays as it is.
    .where(and(eq(documentVersion.id, version.id), sql`${documentVersion.source} is null`))
}

type DocumentRow = typeof document.$inferSelect

async function changeDocument(
  tx: Transaction,
  staff: Staff,
  current: DocumentRow,
  next: Pick<DocumentRow, "title" | "category" | "clientId" | "caseId">
) {
  const before = await takeSnapshot(tx, "document", current.id)
  const isMoved = current.clientId !== next.clientId
  const isOtherCase = current.caseId !== next.caseId
  if (isMoved || isOtherCase) {
    await refuseInvoice(tx, current.id)
    await checkPlace(tx, staff, next)
  }
  await tx
    .update(document)
    .set({
      title: next.title,
      category: next.category,
      clientId: next.clientId,
      caseId: next.caseId,
      updatedAt: new Date(),
      // Another client must not see it just because the first one could.
      ...(isMoved
        ? { sharedVersion: null, sharedAt: null, sharedBy: "", fromClient: false }
        : {}),
    })
    .where(eq(document.id, current.id))
  // The client's log only cares about the client, the history about the case.
  const { title } = next
  if (isMoved) {
    await logDocument(tx, staff, { ...current, caseId: null }, "document-deleted")
  }
  if (isOtherCase) {
    await logDocument(tx, staff, { ...current, clientId: null }, "document-deleted")
  }
  await logDocument(
    tx,
    staff,
    { clientId: next.clientId, caseId: null, title },
    isMoved ? "document-added" : "document-changed"
  )
  await logDocument(
    tx,
    staff,
    { clientId: null, caseId: next.caseId, title },
    isOtherCase ? "document-added" : "document-changed"
  )
  await saveVersion(tx, staff, "document", current.id, before)
  if (current.category !== next.category) {
    await runWorkflows(tx, staff, {
      trigger: "document-filed",
      subjectId: current.id,
      clientId: next.clientId,
      caseId: next.caseId,
      category: next.category,
    })
  }
}

export function updateDocument(
  db: Database,
  staff: Staff,
  documentId: string,
  { title, category, clientId, caseId }: DocumentInput
) {
  return db.transaction(async (tx) => {
    const current = await lockDocument(tx, staff, documentId)
    await changeDocument(tx, staff, current, {
      title,
      category,
      clientId: clientId || null,
      caseId: caseId || null,
    })
  })
}

/** A document without a client becomes one of the case's client. */
export function linkDocument(db: Database, staff: Staff, documentId: string, caseId: string) {
  return db.transaction(async (tx) => {
    const current = await lockDocument(tx, staff, documentId)
    if (!caseId) return changeDocument(tx, staff, current, { ...current, caseId: null })
    const [target] = await tx
      .select({ clientId: legalCase.clientId })
      .from(legalCase)
      .where(and(eq(legalCase.id, caseId), eq(legalCase.organizationId, staff.organizationId)))
    if (!target) throw new DocumentError("INVALID_REFERENCE")
    await changeDocument(tx, staff, current, {
      ...current,
      clientId: current.clientId ?? target.clientId,
      caseId,
    })
  })
}

export async function deleteDocument(db: Database, staff: Staff, documentId: string) {
  if (!staff.canManage) throw new DocumentError("FORBIDDEN")
  await db.transaction(async (tx) => {
    const current = await lockDocument(tx, staff, documentId)
    const before = await takeSnapshot(tx, "document", documentId)
    await refuseInvoice(tx, documentId)
    await discardFiles(tx, { documentId })
    await tx.delete(document).where(eq(document.id, documentId))
    await logDocument(tx, staff, current, "document-deleted")
    await saveVersion(tx, staff, "document", documentId, before)
  })
  await emptyTrash(db)
}

/** Lets the client see one version in the portal. */
export async function shareDocument(
  { db, baseURL }: { db: Database; baseURL: string },
  staff: Staff,
  documentId: string,
  { version, notify }: ShareValues
) {
  const { id: versionId } = await findVersion(db, staff, documentId, version)
  const sharedAt = new Date()
  const clientId = await db.transaction(async (tx) => {
    const current = await lockDocument(tx, staff, documentId)
    const before = await takeSnapshot(tx, "document", documentId)
    if (!current.clientId) throw new DocumentError("NO_CLIENT")
    await tx
      .update(document)
      .set({ sharedVersion: version, sharedAt, sharedBy: staff.name })
      .where(eq(document.id, documentId))
    await logDocument(tx, staff, current, "document-shared", `Version ${version}`)
    await saveVersion(tx, staff, "document", documentId, before)
    return current.clientId
  })
  if (notify) {
    const isInvoice = await db.$count(invoice, eq(invoice.documentId, documentId))
    await notifyPortalUsers({ db, baseURL }, staff, clientId, {
      kind: isInvoice ? "invoice" : "document",
      noticeId: `${versionId}/${sharedAt.getTime()}`,
      tab: isInvoice ? "invoices" : "documents",
    })
  }
}

export function unshareDocument(db: Database, staff: Staff, documentId: string) {
  return db.transaction(async (tx) => {
    const current = await lockDocument(tx, staff, documentId)
    const before = await takeSnapshot(tx, "document", documentId)
    if (!current.sharedVersion) return
    await tx
      .update(document)
      .set({ sharedVersion: null, sharedAt: null, sharedBy: "" })
      .where(eq(document.id, documentId))
    await logDocument(tx, staff, current, "document-unshared")
    await saveVersion(tx, staff, "document", documentId, before)
  })
}

const isShared = and(
  eq(documentVersion.documentId, document.id),
  eq(documentVersion.number, document.sharedVersion)
)

/** For the portal, which checks who may see these clients. */
export async function listSharedDocuments(db: Database, clientIds: string[]) {
  const rows = await db
    .select({ document, version: documentVersion })
    .from(document)
    .innerJoin(documentVersion, isShared)
    .where(and(inArray(document.clientId, clientIds), isNotNull(document.sharedAt)))
    .orderBy(desc(document.sharedAt))
  return rows.map(({ document: row, version }) => ({
    clientId: row.clientId,
    document: {
      id: row.id,
      title: row.title,
      fileName: version.fileName,
      fileType: version.fileType,
      size: version.size,
      sharedAt: row.sharedAt!.getTime(),
      fromClient: row.fromClient,
    },
  }))
}

/** For the portal as well; null unless it is shared with this client. */
export async function readSharedFile(db: Database, clientId: string, documentId: string) {
  const [row] = await db
    .select({ fileKey: documentVersion.fileKey })
    .from(document)
    .innerJoin(documentVersion, isShared)
    .where(and(eq(document.id, documentId), eq(document.clientId, clientId)))
  return row ? getStorage().get(row.fileKey) : null
}

/** For a request for information; the files are handed over separately. */
export async function describeDocuments(db: Database, clientId: string) {
  const rows = await db
    .select({ document, version: documentVersion, summary: documentAnalysis.summary })
    .from(document)
    .innerJoin(documentVersion, isCurrent)
    .leftJoin(
      documentAnalysis,
      and(
        eq(documentAnalysis.documentId, document.id),
        eq(documentAnalysis.version, document.currentVersion)
      )
    )
    .where(eq(document.clientId, clientId))
    .orderBy(document.createdAt)
  return rows.map(({ document: row, version, summary }) => ({
    Bezeichnung: row.title,
    Art: documentCategoryLabels[row.category],
    Datei: version.fileName,
    Format: fileTypes[version.fileType],
    Versionen: row.currentVersion,
    "Vom Mandanten hochgeladen": row.fromClient,
    "Angelegt am": row.createdAt.toISOString(),
    "Freigegeben am": row.sharedAt?.toISOString() ?? null,
    "Zusammenfassung durch KI": summary,
  }))
}
