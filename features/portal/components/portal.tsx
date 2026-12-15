"use client"

import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { Panel, PanelEmpty } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { channelLabels } from "@/features/clients/types/client"
import { PortalDocuments } from "@/features/portal/components/portal-documents"
import { PortalMessageForm } from "@/features/portal/components/portal-message-form"
import { useExportOwnData, usePortal } from "@/features/portal/hooks/use-portal"
import type { PortalClient } from "@/features/portal/types/portal"
import { formatDateTime } from "@/lib/format-date"

function OwnData({ client }: { client: PortalClient }) {
  const exportData = useExportOwnData(client.clientId)
  const facts = [
    ["Name", client.name],
    ["E-Mail", client.email],
    ["Telefon", client.phone],
    ["Adresse", client.address],
  ]
  return (
    <Panel
      title="Ihre Daten"
      action={
        <Button
          variant="outline"
          size="sm"
          disabled={exportData.isPending}
          onClick={() => exportData.mutate()}
        >
          Daten herunterladen
        </Button>
      }
    >
      <dl className="grid gap-4 p-5 text-sm sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 font-medium break-words">{value || "–"}</dd>
          </div>
        ))}
      </dl>
      <p className="px-5 pb-5 text-sm text-muted-foreground">
        Stimmt etwas nicht? Schreiben Sie Ihrer Kanzlei eine Nachricht.
      </p>
      {exportData.error ? (
        <div className="px-5 pb-5">
          <FormMessage>{getClientErrorMessage(exportData.error)}</FormMessage>
        </div>
      ) : null}
    </Panel>
  )
}

function PortalSection({ client }: { client: PortalClient }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="font-heading text-xl font-semibold">{client.organizationName}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Mandant Nr. {client.number}
          {client.responsible ? ` · Zuständig: ${client.responsible}` : ""}
        </p>
      </div>
      <Panel title="Nachrichten und Schriftverkehr">
        {client.communications.length ? (
          <ul>
            {client.communications.map((entry) => (
              <li key={entry.id} className="border-t px-5 py-4 text-sm first:border-t-0">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {entry.subject}
                  {entry.channel === "portal" ? null : (
                    <Badge variant="outline">{channelLabels[entry.channel]}</Badge>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatDateTime(entry.occurredAt)} · {entry.authorName}
                </p>
                {entry.content ? (
                  <p className="mt-2 break-words whitespace-pre-line">{entry.content}</p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <PanelEmpty>Noch keine Nachrichten.</PanelEmpty>
        )}
      </Panel>
      <PortalDocuments client={client} />
      <PortalMessageForm clientId={client.clientId} />
      <OwnData client={client} />
    </div>
  )
}

/** The client's own view; one section for each Kanzlei or mandate. */
export function Portal() {
  const { data, error, isPending } = usePortal()
  return (
    <div className="max-w-3xl">
      <PageHeading
        title="Mandantenportal"
        description="Vertraulicher Austausch mit Ihrer Kanzlei."
      />
      <div className="mt-7 flex flex-col gap-12">
        {error ? <FormMessage>{getClientErrorMessage(error)}</FormMessage> : null}
        {isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Ihre Nachrichten werden geladen …
          </p>
        ) : null}
        {data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Zurzeit hat Sie keine Kanzlei freigeschaltet.
          </p>
        ) : null}
        {data?.map((client) => <PortalSection key={client.clientId} client={client} />)}
      </div>
    </div>
  )
}
