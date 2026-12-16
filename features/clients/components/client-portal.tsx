"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  useInviteToPortal,
  useResendPortalInvitation,
  useRevokePortalAccess,
} from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import {
  portalInviteSchema,
  type ClientDetail,
  type PortalAccess,
} from "@/features/clients/types/client"
import { IntakePanel } from "@/features/intake/components/intake-panel"
import { useAppForm } from "@/hooks/use-app-form"
import { formatDate } from "@/lib/format-date"

function InviteForm({ clientId, email }: { clientId: string; email: string }) {
  const invite = useInviteToPortal(clientId)
  const form = useAppForm({
    defaultValues: { email },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: portalInviteSchema },
    onSubmit: ({ value }) =>
      invite.mutateAsync(portalInviteSchema.parse(value)).then(
        () => {},
        () => {} // Shown through `invite.error`.
      ),
  })

  return (
    <form
      noValidate
      className="flex flex-col gap-4 border-t p-5"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      {invite.error ? <FormMessage>{getClientErrorMessage(invite.error)}</FormMessage> : null}
      {invite.isSuccess ? (
        <FormMessage tone="success">
          Wir haben eine Einladung an {invite.variables.email} geschickt.
        </FormMessage>
      ) : null}
      <div className="max-w-sm">
        <form.AppField name="email">
          {(field) => <field.TextField label="E-Mail-Adresse" type="email" autoComplete="off" />}
        </form.AppField>
      </div>
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-4">Zum Portal einladen</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

function AccessRow({ clientId, access }: { clientId: string; access: PortalAccess }) {
  const [revoking, setRevoking] = React.useState(false)
  const resend = useResendPortalInvitation(clientId)
  const revoke = useRevokePortalAccess(clientId)

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-5 py-3.5 text-sm first:border-t-0">
      <div className="min-w-0 flex-1 basis-56">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          <span className="truncate">{access.email}</span>
          <Badge variant={access.acceptedAt ? "secondary" : "outline"}>
            {access.acceptedAt ? "Aktiv" : access.expired ? "Abgelaufen" : "Eingeladen"}
          </Badge>
        </p>
        <p className="text-muted-foreground">
          {access.acceptedAt
            ? `Zugang seit ${formatDate(access.acceptedAt)}`
            : `${access.expired ? "Abgelaufen am" : "Gültig bis"} ${formatDate(access.expiresAt)}`}
        </p>
      </div>
      {access.acceptedAt ? null : (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Einladung an ${access.email} erneut senden`}
          disabled={resend.isPending}
          onClick={() => resend.mutate(access.id)}
        >
          {resend.isSuccess ? "Gesendet" : "Erneut senden"}
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Zugang von ${access.email} entziehen`}
        onClick={() => setRevoking(true)}
      >
        {access.acceptedAt ? "Entziehen" : "Zurückziehen"}
      </Button>
      {resend.error ? (
        <div className="w-full">
          <FormMessage>{getClientErrorMessage(resend.error)}</FormMessage>
        </div>
      ) : null}
      <ConfirmDialog
        title="Portalzugang entziehen?"
        description={`${access.email} kann das Portal dann nicht mehr nutzen. Ausgetauschte Nachrichten bleiben in der Historie.`}
        confirmLabel="Zugang entziehen"
        error={revoke.error ? getClientErrorMessage(revoke.error) : undefined}
        isPending={revoke.isPending}
        open={revoking}
        onOpenChange={setRevoking}
        onConfirm={() => revoke.mutate(access.id)}
      />
    </li>
  )
}

function PortalAccessPanel({ client }: { client: ClientDetail }) {
  return (
    <Panel title="Mandantenportal">
      {client.portalAccess.length ? (
        <ul>
          {client.portalAccess.map((access) => (
            <AccessRow key={access.id} clientId={client.id} access={access} />
          ))}
        </ul>
      ) : (
        <PanelEmpty>
          Noch kein Zugang. Im Portal schreibt Ihnen der Mandant, lädt Unterlagen hoch und sieht, was
          Sie freigeben: den Stand seiner Akten, Dokumente und Rechnungen. Alles andere bleibt
          intern.
        </PanelEmpty>
      )}
      <InviteForm
        clientId={client.id}
        email={client.portalAccess.length ? "" : client.data.email}
      />
    </Panel>
  )
}

export function ClientPortal({ client }: { client: ClientDetail }) {
  return (
    <div className="flex flex-col gap-5">
      <PortalAccessPanel client={client} />
      <IntakePanel client={client} />
    </div>
  )
}
