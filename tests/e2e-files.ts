import { eq, inArray } from "drizzle-orm"
import { getDb } from "@/lib/db"
import { document, documentVersion, member, user } from "@/lib/db/schema"
import { getStorage } from "@/lib/storage"

/** Removes the files of an e2e account's Kanzlei; call before `deleteAccount()`. */
export async function deleteFiles(email: string) {
  const files = await getDb()
    .select({ key: documentVersion.fileKey })
    .from(documentVersion)
    .innerJoin(document, eq(document.id, documentVersion.documentId))
    .where(
      inArray(
        document.organizationId,
        getDb()
          .select({ id: member.organizationId })
          .from(member)
          .innerJoin(user, eq(user.id, member.userId))
          .where(eq(user.email, email))
      )
    )
  for (const { key } of files) await getStorage().delete(key)
}
