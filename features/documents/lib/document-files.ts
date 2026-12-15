import { eq, inArray, lte } from "drizzle-orm"
import type { Transaction } from "@/features/clients/lib/client-access"
import type { Database } from "@/lib/db"
import { document, documentTrash, documentVersion } from "@/lib/db/schema"
import { getStorage } from "@/lib/storage"

/** Longer than any upload takes. */
const UPLOAD_TIME_MS = 60 * 60 * 1000

/** Deletes files nobody needs any more; what fails is tried again next time. */
export async function emptyTrash(db: Database) {
  const rows = await db
    .select()
    .from(documentTrash)
    .where(lte(documentTrash.deleteAfter, new Date()))
  for (const { fileKey } of rows) {
    try {
      await getStorage().delete(fileKey)
      await db.delete(documentTrash).where(eq(documentTrash.fileKey, fileKey))
    } catch (error) {
      console.error("File could not be deleted", error)
    }
  }
}

/**
 * Stores a file and then runs `save`, which must call `keepFile()` in its
 * transaction. If anything fails, the file is removed again.
 */
export async function withStoredFile<T>(
  db: Database,
  organizationId: string,
  data: Uint8Array<ArrayBuffer>,
  save: (fileKey: string) => Promise<T>
) {
  const fileKey = `${organizationId}/${crypto.randomUUID()}`
  await db
    .insert(documentTrash)
    .values({ fileKey, deleteAfter: new Date(Date.now() + UPLOAD_TIME_MS) })
  try {
    await getStorage().put(fileKey, data)
    return await save(fileKey)
  } catch (error) {
    await db
      .update(documentTrash)
      .set({ deleteAfter: new Date() })
      .where(eq(documentTrash.fileKey, fileKey))
    await emptyTrash(db)
    throw error
  }
}

export async function keepFile(tx: Transaction, fileKey: string) {
  await tx.delete(documentTrash).where(eq(documentTrash.fileKey, fileKey))
}

/**
 * Marks the files of documents that are about to be deleted. Call `emptyTrash()`
 * after the transaction.
 */
export async function discardFiles(
  tx: Transaction,
  target: { documentId: string } | { clientId: string }
) {
  // Locked, so that no version is added in the meantime.
  const documents = await tx
    .select({ id: document.id })
    .from(document)
    .where(
      "documentId" in target
        ? eq(document.id, target.documentId)
        : eq(document.clientId, target.clientId)
    )
    .for("update")
  if (!documents.length) return
  const files = await tx
    .select({ fileKey: documentVersion.fileKey })
    .from(documentVersion)
    .where(
      inArray(
        documentVersion.documentId,
        documents.map(({ id }) => id)
      )
    )
  const deleteAfter = new Date()
  await tx
    .insert(documentTrash)
    .values(files.map(({ fileKey }) => ({ fileKey, deleteAfter })))
}
