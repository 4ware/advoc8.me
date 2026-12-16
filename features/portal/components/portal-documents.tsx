"use client"

import { Panel, PanelEmpty } from "@/components/panel"
import { fileTypes, type SharedDocument } from "@/features/documents/types/document"
import { DownloadButton } from "@/features/portal/components/download-button"
import { PortalUpload } from "@/features/portal/components/portal-upload"
import type { PortalClient } from "@/features/portal/types/portal"
import { formatDate } from "@/lib/format-date"
import { formatSize } from "@/lib/format-size"

function DocumentPanel({
  title,
  verb,
  empty,
  action,
  clientId,
  documents,
}: {
  title: string
  /** How the document got here, in front of the date. */
  verb: string
  empty: string
  action?: React.ReactNode
  clientId: string
  documents: SharedDocument[]
}) {
  return (
    <Panel title={title} action={action}>
      {documents.length ? (
        <ul>
          {documents.map((document) => (
            <li
              key={document.id}
              className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4 text-sm first:border-t-0"
            >
              <div className="min-w-0">
                <p className="font-medium break-words">{document.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {fileTypes[document.fileType]}, {formatSize(document.size)} · {verb}{" "}
                  {formatDate(document.sharedAt)}
                </p>
              </div>
              <DownloadButton clientId={clientId} document={document} />
            </li>
          ))}
        </ul>
      ) : (
        <PanelEmpty>{empty}</PanelEmpty>
      )}
    </Panel>
  )
}

/** What the Kanzlei has shared, and what the client has uploaded. */
export function PortalDocuments({ client }: { client: PortalClient }) {
  return (
    <div className="flex flex-col gap-5">
      <DocumentPanel
        title="Von Ihrer Kanzlei"
        verb="freigegeben am"
        empty="Noch keine Dokumente."
        clientId={client.clientId}
        documents={client.documents.filter(({ fromClient }) => !fromClient)}
      />
      <DocumentPanel
        title="Von Ihnen"
        verb="hochgeladen am"
        empty="Laden Sie hier Unterlagen für Ihre Kanzlei hoch, zum Beispiel Verträge, Bescheide oder Fotos."
        action={<PortalUpload client={client} />}
        clientId={client.clientId}
        documents={client.documents.filter(({ fromClient }) => fromClient)}
      />
    </div>
  )
}
