"use client"

import { Button } from "@/components/ui/button"
import { useIsReading, useReadTexts } from "@/features/documents/hooks/use-documents"
import type { FileType } from "@/features/documents/types/document"

/** Says that the search is incomplete, and offers to fix it. */
export function UnreadNotice({
  files,
}: {
  files: Array<{ id: string; version: number; fileType: FileType }>
}) {
  const read = useReadTexts()
  const isReading = useIsReading()
  if (!files.length) return null
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-wash px-4 py-3 text-sm text-heading"
    >
      <span>
        {files.length === 1
          ? "Ein Dokument ist noch nicht durchsuchbar."
          : `${files.length} Dokumente sind noch nicht durchsuchbar.`}{" "}
        {isReading ? "Der Text wird gerade gelesen, bitte lassen Sie das Fenster offen." : null}
        {read.isError && !isReading ? "Das Lesen hat nicht bei allen geklappt." : null}
      </span>
      {isReading ? null : (
        <Button variant="outline" size="sm" onClick={() => read.mutate(files)}>
          Text jetzt lesen
        </Button>
      )}
    </div>
  )
}
