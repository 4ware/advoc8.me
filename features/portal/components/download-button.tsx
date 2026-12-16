"use client"

import { DownloadIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import type { SharedDocument } from "@/features/documents/types/document"
import { useDownloadSharedDocument } from "@/features/portal/hooks/use-portal"

export function DownloadButton({
  clientId,
  document,
}: {
  clientId: string
  document: SharedDocument
}) {
  const download = useDownloadSharedDocument(clientId)
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="outline"
        size="sm"
        aria-label={`${document.title} herunterladen`}
        disabled={download.isPending}
        onClick={() => download.mutate(document)}
      >
        <DownloadIcon />
        Herunterladen
      </Button>
      {download.error ? (
        <p role="alert" className="text-xs text-destructive">
          {getClientErrorMessage(download.error)}
        </p>
      ) : null}
    </div>
  )
}
