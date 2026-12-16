"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { PlusIcon } from "lucide-react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FormDialog } from "@/features/clients/components/form-dialog"
import {
  useAddCommunication,
  useDeleteCommunication,
  useMarkMessageRead,
} from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { getReplySubject } from "@/features/clients/lib/reply-subject"
import { channelOptions, directionOptions } from "@/features/clients/lib/options"
import { getToday } from "@/features/clients/lib/retention"
import {
  channelLabels,
  communicationInputSchema,
  directionLabels,
  type ClientDetail,
  type Communication,
  type CommunicationInput,
} from "@/features/clients/types/client"
import { useAppForm } from "@/hooks/use-app-form"
import { formatDateTime } from "@/lib/format-date"

function CommunicationForm({
  client,
  replyTo,
  onDone,
}: {
  client: ClientDetail
  /** A portal message to answer, which counts as reading it. */
  replyTo?: Communication
  onDone: () => void
}) {
  const add = useAddCommunication(client.id)
  const { mutate: markRead } = useMarkMessageRead(client.id)
  const hasPortal = client.portalAccess.some(({ acceptedAt }) => acceptedAt)
  const defaultValues: CommunicationInput = {
    channel: hasPortal ? "portal" : "phone",
    direction: "inbound",
    occurredOn: getToday(),
    contactId: "",
    subject: replyTo ? getReplySubject(replyTo.subject) : "",
    content: "",
    visibleToClient: false,
  }
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: communicationInputSchema },
    onSubmit: async ({ value }) => {
      try {
        await add.mutateAsync(communicationInputSchema.parse(value))
      } catch {
        return // Shown through `add.error`.
      }
      if (replyTo && !replyTo.readAt) markRead(replyTo.id)
      onDone()
    },
  })

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      {add.error ? <FormMessage>{getClientErrorMessage(add.error)}</FormMessage> : null}
      {replyTo ? null : (
        <form.AppField name="channel">
          {(field) => (
            <field.SelectField
              label="Art"
              options={channelOptions.filter(({ value }) => value !== "portal" || hasPortal)}
            />
          )}
        </form.AppField>
      )}
      <form.Subscribe selector={(state) => state.values.channel}>
        {(channel) =>
          channel === "portal" ? (
            <p className="text-sm text-muted-foreground">
              Die Nachricht erscheint sofort im Mandantenportal. Der Mandant erhält eine E-Mail
              ohne den Inhalt.
            </p>
          ) : (
            <>
              {channel === "note" ? null : (
                <form.AppField name="direction">
                  {(field) => <field.SelectField label="Richtung" options={directionOptions} />}
                </form.AppField>
              )}
              <form.AppField name="occurredOn">
                {(field) => <field.TextField label="Datum" type="date" max={getToday()} />}
              </form.AppField>
              <form.AppField name="contactId">
                {(field) => (
                  <field.SelectField
                    label="Mit"
                    options={[
                      { value: "", label: client.name },
                      ...client.contacts.map(({ id, name }) => ({ value: id, label: name })),
                    ]}
                  />
                )}
              </form.AppField>
            </>
          )
        }
      </form.Subscribe>
      <form.AppField name="subject">
        {(field) => <field.TextField label="Betreff" />}
      </form.AppField>
      <form.AppField name="content">
        {(field) => <field.TextareaField label="Inhalt" rows={5} />}
      </form.AppField>
      <form.Subscribe selector={(state) => state.values.channel}>
        {(channel) =>
          hasPortal && channel !== "portal" && channel !== "note" ? (
            <form.AppField name="visibleToClient">
              {(field) => (
                <field.CheckboxField
                  label="Im Mandantenportal zeigen"
                  description="Der Mandant sieht Betreff und Inhalt."
                />
              )}
            </form.AppField>
          ) : null
        }
      </form.Subscribe>
      <form.AppForm>
        <form.Subscribe selector={(state) => state.values.channel}>
          {(channel) => (
            <form.SubmitButton>
              {channel === "portal" ? "Nachricht senden" : "Speichern"}
            </form.SubmitButton>
          )}
        </form.Subscribe>
      </form.AppForm>
    </form>
  )
}

/** Who has read a portal message, seen from the Kanzlei. */
function ReadState({ entry }: { entry: Communication }) {
  if (!entry.visibleToClient || isClientMessage(entry)) return null
  return entry.readAt
    ? ` · vom Mandanten gelesen am ${formatDateTime(entry.readAt)}`
    : " · vom Mandanten noch nicht gelesen"
}

const isClientMessage = ({ channel, direction }: Communication) =>
  channel === "portal" && direction === "inbound"

function HistoryEntry({
  clientId,
  entry,
  onReply,
}: {
  clientId: string
  entry: Communication
  /** Missing when the client can't be reached through the portal. */
  onReply?: () => void
}) {
  const markRead = useMarkMessageRead(clientId)
  const isNew = isClientMessage(entry) && !entry.readAt
  const [deleting, setDeleting] = React.useState(false)
  const remove = useDeleteCommunication(clientId)
  const isNote = entry.channel === "note"

  return (
    <li className="border-t px-5 py-4 text-sm first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="font-medium break-words">{entry.subject}</p>
        {isNew ? <Badge>Neu</Badge> : null}
        <Badge variant="outline">{channelLabels[entry.channel]}</Badge>
        {isNote ? null : <Badge variant="outline">{directionLabels[entry.direction]}</Badge>}
        {entry.visibleToClient ? <Badge variant="secondary">Im Portal</Badge> : null}
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {formatDateTime(entry.occurredAt)} · {entry.authorName}
        {entry.contactName ? ` · mit ${entry.contactName}` : ""}
        <ReadState entry={entry} />
      </p>
      {entry.content ? (
        <p className="mt-2 break-words whitespace-pre-line">{entry.content}</p>
      ) : null}
      {isClientMessage(entry) ? (
        <div className="mt-1 -ml-2.5 flex flex-wrap gap-1">
          {onReply ? (
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Auf „${entry.subject}“ antworten`}
              onClick={onReply}
            >
              Antworten
            </Button>
          ) : null}
          {isNew ? (
            <Button
              variant="ghost"
              size="sm"
              aria-label={`„${entry.subject}“ als gelesen markieren`}
              disabled={markRead.isPending}
              onClick={() => markRead.mutate(entry.id)}
            >
              Als gelesen markieren
            </Button>
          ) : null}
        </div>
      ) : null}
      {markRead.error ? (
        <FormMessage>{getClientErrorMessage(markRead.error)}</FormMessage>
      ) : null}
      {entry.canDelete ? (
        <Button
          variant="ghost"
          size="sm"
          className="mt-1 -ml-2.5"
          aria-label={`Eintrag „${entry.subject}“ löschen`}
          onClick={() => setDeleting(true)}
        >
          Löschen
        </Button>
      ) : null}
      <ConfirmDialog
        title="Eintrag löschen?"
        description="Der Eintrag verschwindet endgültig, auch aus dem Mandantenportal."
        confirmLabel="Löschen"
        error={remove.error ? getClientErrorMessage(remove.error) : undefined}
        isPending={remove.isPending}
        open={deleting}
        onOpenChange={setDeleting}
        onConfirm={() => remove.mutate(entry.id)}
      />
    </li>
  )
}

export function ClientHistory({ client }: { client: ClientDetail }) {
  const [adding, setAdding] = React.useState(false)
  const [replyTo, setReplyTo] = React.useState<Communication>()
  const hasPortal = client.portalAccess.some(({ acceptedAt }) => acceptedAt)
  return (
    <Panel
      title="Kommunikationshistorie"
      action={
        <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
          <PlusIcon />
          Eintrag hinzufügen
        </Button>
      }
    >
      {client.communications.length ? (
        <ul>
          {client.communications.map((entry) => (
            <HistoryEntry
              key={entry.id}
              clientId={client.id}
              entry={entry}
              onReply={hasPortal ? () => setReplyTo(entry) : undefined}
            />
          ))}
        </ul>
      ) : (
        <PanelEmpty>Noch keine Einträge.</PanelEmpty>
      )}
      <FormDialog
        title="Eintrag hinzufügen"
        description="Halten Sie Gespräche, Briefe und E-Mails fest."
        open={adding}
        onOpenChange={setAdding}
      >
        <CommunicationForm client={client} onDone={() => setAdding(false)} />
      </FormDialog>
      <FormDialog
        title="Antworten"
        description={`Auf „${replyTo?.subject}“`}
        open={replyTo !== undefined}
        onOpenChange={(open) => {
          if (!open) setReplyTo(undefined)
        }}
      >
        <CommunicationForm
          client={client}
          replyTo={replyTo}
          onDone={() => setReplyTo(undefined)}
        />
      </FormDialog>
    </Panel>
  )
}
