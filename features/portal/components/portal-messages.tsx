"use client"

import * as React from "react"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { getReplySubject } from "@/features/clients/lib/reply-subject"
import { channelLabels } from "@/features/clients/types/client"
import { PortalMessageForm } from "@/features/portal/components/portal-message-form"
import { useMarkRead } from "@/features/portal/hooks/use-portal"
import type { PortalClient } from "@/features/portal/types/portal"
import { formatDateTime } from "@/lib/format-date"

type Entry = PortalClient["communications"][number]

const isFromClient = ({ channel, direction }: Entry) =>
  channel === "portal" && direction === "inbound"

function MessageRow({
  entry,
  isNew,
  onReply,
}: {
  entry: Entry
  isNew: boolean
  onReply: () => void
}) {
  return (
    <li className="border-t px-5 py-4 text-sm first:border-t-0">
      <p className="flex flex-wrap items-center gap-2 font-medium">
        <span className="min-w-0 break-words">{entry.subject}</span>
        {isNew ? <Badge>Neu</Badge> : null}
        {entry.channel === "portal" ? null : (
          <Badge variant="outline">{channelLabels[entry.channel]}</Badge>
        )}
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {formatDateTime(entry.occurredAt)} · {entry.authorName}
        {isFromClient(entry) ? " · an die Kanzlei" : ""}
      </p>
      {entry.content ? (
        <p className="mt-2 break-words whitespace-pre-line">{entry.content}</p>
      ) : null}
      {isFromClient(entry) ? null : (
        <Button
          variant="ghost"
          size="sm"
          className="mt-1 -ml-2.5"
          aria-label={`Auf „${entry.subject}“ antworten`}
          onClick={onReply}
        >
          Antworten
        </Button>
      )}
    </li>
  )
}

/** Opening the list counts as reading it. */
export function PortalMessages({ client }: { client: PortalClient }) {
  const { mutate: markRead, error } = useMarkRead(client.clientId)
  const [reply, setReply] = React.useState({ count: 0, subject: "" })
  const formRef = React.useRef<HTMLDivElement>(null)
  const unread = client.communications.filter(({ isUnread }) => isUnread).map(({ id }) => id)
  // The marks stay until the list is left, although the entries are read by then.
  const [newIds, setNewIds] = React.useState(unread)
  const added = unread.filter((id) => !newIds.includes(id))
  if (added.length) setNewIds([...newIds, ...added])

  const unreadKey = unread.join(",")
  React.useEffect(() => {
    if (unreadKey) markRead(unreadKey.split(","))
  }, [unreadKey, markRead])

  return (
    <div className="flex flex-col gap-5">
      <div ref={formRef}>
        <PortalMessageForm
          key={reply.count}
          clientId={client.clientId}
          subject={reply.subject}
        />
      </div>
      {error ? <FormMessage>{getClientErrorMessage(error)}</FormMessage> : null}
      <Panel title="Nachrichten und Schriftverkehr">
        {client.communications.length ? (
          <ul>
            {client.communications.map((entry) => (
              <MessageRow
                key={entry.id}
                entry={entry}
                isNew={newIds.includes(entry.id)}
                onReply={() => {
                  setReply({ count: reply.count + 1, subject: getReplySubject(entry.subject) })
                  formRef.current?.scrollIntoView({ block: "center" })
                }}
              />
            ))}
          </ul>
        ) : (
          <PanelEmpty>Noch keine Nachrichten.</PanelEmpty>
        )}
      </Panel>
    </div>
  )
}
