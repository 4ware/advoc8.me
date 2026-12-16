"use client"

import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { useExportOwnData } from "@/features/portal/hooks/use-portal"
import type { PortalClient } from "@/features/portal/types/portal"

export function PortalOwnData({ client }: { client: PortalClient }) {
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
