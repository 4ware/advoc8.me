"use client"

import * as React from "react"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { useClient } from "@/features/clients/hooks/use-clients"
import { useShareDocument, useUnshareDocument } from "@/features/documents/hooks/use-documents"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import type { DocumentDetail } from "@/features/documents/types/document"
import { formatDateTime } from "@/lib/format-date"

function ShareControls({ document }: { document: DocumentDetail }) {
  const id = React.useId()
  const client = useClient(document.clientId)
  const share = useShareDocument(document.id)
  const unshare = useUnshareDocument(document.id)
  const [notify, setNotify] = React.useState(true)
  const error = share.error ?? unshare.error
  const hasAccess = client.data?.portalAccess.some(({ acceptedAt }) => acceptedAt)
  const isCurrentShared = document.sharedVersion === document.currentVersion

  return (
    <div className="flex flex-col items-start gap-4 p-5 text-sm">
      {document.fromClient ? <p>Der Mandant hat dieses Dokument im Portal hochgeladen.</p> : null}
      {document.sharedVersion ? (
        <p>
          Der Mandant sieht <strong>Version {document.sharedVersion}</strong> im Portal,
          {document.fromClient && document.sharedVersion === 1 ? " hochgeladen" : " freigegeben"} am{" "}
          {formatDateTime(document.sharedAt!)} von {document.sharedBy}.
          {isCurrentShared ? null : " Die aktuelle Version ist noch nicht freigegeben."}
        </p>
      ) : (
        <p className="text-muted-foreground">
          Nur die Kanzlei kann dieses Dokument sehen. Mit der Freigabe erscheint die aktuelle
          Version im Mandantenportal. Spätere Versionen geben Sie einzeln frei.
        </p>
      )}
      {client.data && !hasAccess ? (
        <p className="text-muted-foreground">
          Dieser Mandant hat noch keinen Zugang zum Portal.{" "}
          <TextLink href={`/clients/${document.clientId}?tab=portal`}>Jetzt einladen</TextLink>
        </p>
      ) : null}
      {error ? <FormMessage>{getDocumentErrorMessage(error)}</FormMessage> : null}
      {isCurrentShared ? null : (
        <>
          <div className="flex items-center gap-2">
            <Checkbox
              id={`${id}-notify`}
              checked={notify}
              onCheckedChange={(checked) => setNotify(checked === true)}
            />
            <label htmlFor={`${id}-notify`}>Mandant per E-Mail benachrichtigen</label>
          </div>
          <Button
            disabled={share.isPending}
            onClick={() => share.mutate({ version: document.currentVersion, notify })}
          >
            Version {document.currentVersion} freigeben
          </Button>
        </>
      )}
      {document.sharedVersion ? (
        <Button
          variant="outline"
          disabled={unshare.isPending}
          onClick={() => unshare.mutate(undefined)}
        >
          Freigabe beenden
        </Button>
      ) : null}
    </div>
  )
}

/** What the client can see in the portal. */
export function SharePanel({ document }: { document: DocumentDetail }) {
  return (
    <Panel title="Freigabe für den Mandanten">
      {document.clientId ? (
        <ShareControls key={document.clientId} document={document} />
      ) : (
        <PanelEmpty>Ordnen Sie das Dokument einem Mandanten zu, um es freizugeben.</PanelEmpty>
      )}
    </Panel>
  )
}
