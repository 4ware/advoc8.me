import { and, count, desc, eq, inArray, isNotNull, sql, type SQL } from "drizzle-orm"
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
import { notifyPortalUsers } from "@/features/portal/lib/portal-service"
import type { Database } from "@/lib/db"
import { client, document, documentVersion, organization } from "@/lib/db/schema"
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
  { search = "", clientId, category }: DocumentQuery
) {
  const terms = getSearchTerms(search)
  // Any of the words: some may only be in the title or inside another word.
  const query = sql`to_tsquery('german', ${terms.map((term) => `${term}:*`).join(" | ")})`
  const inKanzlei = eq(document.organizationId, staff.organizationId)
  const where = and(
    inKanzlei,
    clientId ? eq(document.clientId, clientId) : undefined,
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
      currentVersion: document.currentVersion,
      sharedVersion: document.sharedVersion,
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
          inKanzlei,
          clientId ? eq(document.clientId, clientId) : undefined,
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
    .select({ document, client })
    .from(document)
    .leftJoin(client, eq(client.id, document.clientId))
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
  return {
    id: row.document.id,
    title: row.document.title,
    category: row.document.category,
    clientId: row.document.clientId ?? "",
    clientName: row.client?.name ?? null,
    currentVersion: row.document.currentVersion,
    sharedVersion: row.document.sharedVersion,
    sharedAt: row.document.sharedAt?.getTime() ?? null,
    sharedBy: row.document.sharedBy,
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

async function findClient(tx: Transaction, staff: Staff, clientId: string) {
  const [row] = await tx
    .select()
    .from(client)
    .where(and(eq(client.id, clientId), eq(client.organizationId, staff.organizationId)))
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

/** Documents belong to the client's record, so its log covers them. */
async function logDocument(
  tx: Transaction,
  staff: Staff,
  clientId: string | null,
  action: AuditAction
) {
  if (clientId) await logAction(tx, staff, await findClient(tx, staff, clientId), action)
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

function createDocument(
  db: Database,
  staff: Staff,
  { title, category, clientId }: DocumentInput,
  { data, ...version }: NewVersion
) {
  return withStoredFile(db, staff.organizationId, data, (fileKey) =>
    db.transaction(async (tx) => {
      if (clientId) await findClient(tx, staff, clientId)
      const [created] = await tx
        .insert(document)
        .values({
          organizationId: staff.organizationId,
          clientId: clientId || null,
          title,
          category,
        })
        .returning({ id: document.id })
      await tx
        .insert(documentVersion)
        .values({ ...version, documentId: created.id, number: 1, fileKey, createdBy: staff.name })
      await keepFile(tx, fileKey)
      await logDocument(tx, staff, clientId || null, "document-added")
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
      const number = current.currentVersion + 1
      await tx
        .insert(documentVersion)
        .values({ ...version, documentId, number, fileKey, createdBy: staff.name })
      await keepFile(tx, fileKey)
      await tx
        .update(document)
        .set({ currentVersion: number, updatedAt: new Date() })
        .where(eq(document.id, documentId))
      await logDocument(tx, staff, current.clientId, "document-changed")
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
  { file, ...input }: UploadValues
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

export function updateDocument(
  db: Database,
  staff: Staff,
  documentId: string,
  { title, category, clientId }: DocumentInput
) {
  return db.transaction(async (tx) => {
    const current = await lockDocument(tx, staff, documentId)
    const isMoved = (current.clientId ?? "") !== clientId
    if (isMoved && clientId) await findClient(tx, staff, clientId)
    await tx
      .update(document)
      .set({
        title,
        category,
        clientId: clientId || null,
        updatedAt: new Date(),
        // Another client must not see it just because the first one could.
        ...(isMoved ? { sharedVersion: null, sharedAt: null, sharedBy: "" } : {}),
      })
      .where(eq(document.id, documentId))
    if (isMoved) await logDocument(tx, staff, current.clientId, "document-deleted")
    await logDocument(
      tx,
      staff,
      clientId || null,
      isMoved ? "document-added" : "document-changed"
    )
  })
}

export async function deleteDocument(db: Database, staff: Staff, documentId: string) {
  if (!staff.canManage) throw new DocumentError("FORBIDDEN")
  await db.transaction(async (tx) => {
    const current = await lockDocument(tx, staff, documentId)
    await discardFiles(tx, { documentId })
    await tx.delete(document).where(eq(document.id, documentId))
    await logDocument(tx, staff, current.clientId, "document-deleted")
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
    if (!current.clientId) throw new DocumentError("NO_CLIENT")
    await tx
      .update(document)
      .set({ sharedVersion: version, sharedAt, sharedBy: staff.name })
      .where(eq(document.id, documentId))
    await logDocument(tx, staff, current.clientId, "document-shared")
    return current.clientId
  })
  if (notify) {
    await notifyPortalUsers(
      { db, baseURL },
      staff,
      clientId,
      `${versionId}/${sharedAt.getTime()}`,
      "document"
    )
  }
}

export function unshareDocument(db: Database, staff: Staff, documentId: string) {
  return db.transaction(async (tx) => {
    const current = await lockDocument(tx, staff, documentId)
    if (!current.sharedVersion) return
    await tx
      .update(document)
      .set({ sharedVersion: null, sharedAt: null, sharedBy: "" })
      .where(eq(document.id, documentId))
    await logDocument(tx, staff, current.clientId, "document-unshared")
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
    .select({ document, version: documentVersion })
    .from(document)
    .innerJoin(documentVersion, isCurrent)
    .where(eq(document.clientId, clientId))
    .orderBy(document.createdAt)
  return rows.map(({ document: row, version }) => ({
    Bezeichnung: row.title,
    Art: documentCategoryLabels[row.category],
    Datei: version.fileName,
    Format: fileTypes[version.fileType],
    Versionen: row.currentVersion,
    "Angelegt am": row.createdAt.toISOString(),
    "Freigegeben am": row.sharedAt?.toISOString() ?? null,
  }))
}
