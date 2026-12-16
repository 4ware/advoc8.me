"use client"

import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { usePortalNews } from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"

/** For the dashboard: what clients sent that nobody has looked at yet. */
export function PortalNewsPanel() {
  const { data, error } = usePortalNews()
  if (!error && !data?.length) return null
  return (
    <Panel title="Neu aus dem Mandantenportal">
      {error ? (
        <div className="p-5">
          <FormMessage>{getClientErrorMessage(error)}</FormMessage>
        </div>
      ) : (
        <ul>
          {data?.map(({ clientId, clientName, messages, documents, hasIntake }) => {
            const client = `/clients/${clientId}`
            return (
              <li
                key={clientId}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t px-5 py-3.5 text-sm first:border-t-0"
              >
                <span className="min-w-0 font-medium break-words">{clientName}</span>
                <span className="flex flex-wrap gap-x-5 gap-y-1">
                  {hasIntake ? (
                    <TextLink href={`${client}?tab=portal`}>Mandatsaufnahme prüfen</TextLink>
                  ) : null}
                  {messages ? (
                    <TextLink href={`${client}?tab=history`}>
                      {messages === 1 ? "1 Nachricht" : `${messages} Nachrichten`}
                    </TextLink>
                  ) : null}
                  {documents ? (
                    <TextLink href={`${client}?tab=documents`}>
                      {documents === 1 ? "1 Dokument" : `${documents} Dokumente`}
                    </TextLink>
                  ) : null}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
