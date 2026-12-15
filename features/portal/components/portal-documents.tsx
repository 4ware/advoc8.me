"use client"

import { DownloadIcon } from "lucide-react"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { fileTypes } from "@/features/documents/types/document"
import { useDownloadSharedDocument } from "@/features/portal/hooks/use-portal"
import type { PortalClient } from "@/features/portal/types/portal"
import { formatDate } from "@/lib/format-date"
import { formatSize } from "@/lib/format-size"

/** What the Kanzlei has shared with this client. */
export function PortalDocuments({ client }: { client: PortalClient }) {
  const download = useDownloadSharedDocument(client.clientId)
  return (
    <Panel title="Dokumente">
      {client.documents.length ? (
        <ul>
          {client.documents.map((document) => (
            <li
              key={document.id}
              className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4 text-sm first:border-t-0"
            >
              <div className="min-w-0">
                <p className="font-medium break-words">{document.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {fileTypes[document.fileType]}, {formatSize(document.size)} · freigegeben am{" "}
                  {formatDate(document.sharedAt)}
                </p>
              </div>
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
            </li>
          ))}
        </ul>
      ) : (
        <PanelEmpty>Noch keine Dokumente.</PanelEmpty>
      )}
      {download.error ? (
        <div className="border-t p-5">
          <FormMessage>{getClientErrorMessage(download.error)}</FormMessage>
        </div>
      ) : null}
    </Panel>
  )
}
