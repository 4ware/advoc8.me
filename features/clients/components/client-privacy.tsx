"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { Button } from "@/components/ui/button"
import {
  useActivity,
  useDeleteClient,
  useExportClient,
} from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { RETENTION_YEARS } from "@/features/clients/lib/retention"
import { auditActionLabels, type ClientDetail } from "@/features/clients/types/client"
import { formatDate, formatDateTime } from "@/lib/format-date"

function getRetentionText({ status, retainedUntil, deletable }: ClientDetail) {
  if (status === "prospect") return "Keine Pflicht, da kein Mandat zustande kam"
  if (!retainedUntil) return `${RETENTION_YEARS} Jahre ab Ende des Jahres, in dem das Mandat endet`
  return `${deletable ? "Abgelaufen am" : "Bis"} ${formatDate(retainedUntil)}`
}

function Overview({ client }: { client: ClientDetail }) {
  const { privacyNoticeOn, emailConsentOn } = client.data
  const facts = [
    ["Datenschutzhinweise (Art. 13 DSGVO)", privacyNoticeOn ? `Übergeben am ${formatDate(privacyNoticeOn)}` : "Noch nicht übergeben"],
    ["Einwilligung in E-Mail-Kontakt", emailConsentOn ? `Erteilt am ${formatDate(emailConsentOn)}` : "Nicht erteilt"],
    ["Aufbewahrung der Handakte (§ 50 BRAO)", getRetentionText(client)],
  ]
  return (
    <Panel title="Datenschutz">
      <dl className="grid gap-5 p-5 text-sm sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}

function ExportPanel({ clientId }: { clientId: string }) {
  const exportClient = useExportClient(clientId)
  return (
    <Panel title="Datenauskunft">
      <div className="flex flex-col items-start gap-4 p-5 text-sm">
        <p className="max-w-prose text-muted-foreground">
          Alle gespeicherten Daten des Mandanten als Datei (Art. 15 und 20 DSGVO). Gegenseiten
          und Konfliktprüfungen sind nicht enthalten. Interne Notizen und Angaben zu Kontakten
          schon: Bitte prüfen Sie die Datei, bevor Sie sie herausgeben.
        </p>
        {exportClient.error ? (
          <FormMessage>{getClientErrorMessage(exportClient.error)}</FormMessage>
        ) : null}
        <Button
          variant="outline"
          disabled={exportClient.isPending}
          onClick={() => exportClient.mutate(undefined)}
        >
          Datenauskunft herunterladen
        </Button>
      </div>
    </Panel>
  )
}

function DeletePanel({ client }: { client: ClientDetail }) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const remove = useDeleteClient(client.id)
  return (
    <Panel title="Löschung">
      <div className="flex flex-col items-start gap-4 p-5 text-sm">
        <p className="max-w-prose text-muted-foreground">
          {client.deletable
            ? "Löscht Stammdaten, Kontakte, Historie, Konfliktprüfungen und Portalzugänge endgültig. Im Protokoll bleibt nur die Mandantennummer. Bitte prüfen Sie vorher, ob andere Fristen gelten, zum Beispiel aus dem Steuerrecht."
            : "Eine Löschung ist erst möglich, wenn das Mandat beendet und die Aufbewahrungsfrist abgelaufen ist."}
        </p>
        <Button
          variant="destructive"
          disabled={!client.deletable}
          onClick={() => setOpen(true)}
        >
          Mandant löschen
        </Button>
      </div>
      <ConfirmDialog
        title={`${client.name} endgültig löschen?`}
        description="Das lässt sich nicht rückgängig machen."
        confirmLabel="Endgültig löschen"
        error={remove.error ? getClientErrorMessage(remove.error) : undefined}
        isPending={remove.isPending || remove.isSuccess}
        open={open}
        onOpenChange={setOpen}
        onConfirm={() =>
          remove.mutate(undefined, { onSuccess: () => router.replace("/clients") })
        }
      />
    </Panel>
  )
}

function ActivityPanel({ clientId }: { clientId: string }) {
  const { data, error } = useActivity(clientId)
  return (
    <Panel title="Zugriffsprotokoll">
      {error ? (
        <div className="p-5">
          <FormMessage>{getClientErrorMessage(error)}</FormMessage>
        </div>
      ) : null}
      <ul className="max-h-96 overflow-y-auto">
        {data?.map(({ id, action, userName, createdAt }) => (
          <li
            key={id}
            className="flex flex-wrap justify-between gap-x-4 border-t px-5 py-2.5 text-sm first:border-t-0"
          >
            <span>{auditActionLabels[action]}</span>
            <span className="text-muted-foreground">
              {userName} · {formatDateTime(createdAt)}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function ClientPrivacy({ client }: { client: ClientDetail }) {
  return (
    <div className="flex flex-col gap-5">
      <Overview client={client} />
      {client.canManage ? (
        <>
          <ExportPanel clientId={client.id} />
          <DeletePanel client={client} />
          <ActivityPanel clientId={client.id} />
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Auskunft, Löschung und Protokoll stehen Inhabern und Admins zur Verfügung.
        </p>
      )}
    </div>
  )
}
