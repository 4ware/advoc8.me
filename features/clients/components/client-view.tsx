"use client"

import Link from "next/link"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { TextLink } from "@/components/text-link"
import { ClientConflicts } from "@/features/clients/components/client-conflicts"
import { ClientContacts } from "@/features/clients/components/client-contacts"
import { ClientHistory } from "@/features/clients/components/client-history"
import { ClientMasterData } from "@/features/clients/components/client-master-data"
import { ClientPortal } from "@/features/clients/components/client-portal"
import { ClientPrivacy } from "@/features/clients/components/client-privacy"
import { MandateActions } from "@/features/clients/components/mandate-actions"
import {
  ClientStatusBadge,
  ConflictStatusBadge,
} from "@/features/clients/components/status-badges"
import { useClient } from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { clientTabs, type ClientTab } from "@/features/clients/lib/tabs"

const tabContents = {
  data: ClientMasterData,
  contacts: ClientContacts,
  history: ClientHistory,
  conflicts: ClientConflicts,
  portal: ClientPortal,
  privacy: ClientPrivacy,
}

/** Everything about one client, split into sections with their own address. */
export function ClientView({ clientId, tab }: { clientId: string; tab: ClientTab }) {
  const { data: client, error, isPending } = useClient(clientId)
  const TabContent = tabContents[tab]

  if (!client) {
    return (
      <div className="flex flex-col items-start gap-4">
        {isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Mandant wird geladen …
          </p>
        ) : (
          <FormMessage>{getClientErrorMessage(error)}</FormMessage>
        )}
        <TextLink href="/clients">Zurück zu allen Mandanten</TextLink>
      </div>
    )
  }

  return (
    <>
      <PageHeading
        title={client.name}
        description={
          <div className="flex flex-wrap items-center gap-2">
            Mandant Nr. {client.number}
            <ClientStatusBadge status={client.status} />
            <ConflictStatusBadge status={client.conflictStatus} />
          </div>
        }
      >
        <MandateActions client={client} />
      </PageHeading>
      <nav
        aria-label="Bereiche des Mandanten"
        className="mt-6 flex gap-1 overflow-x-auto border-b"
      >
        {clientTabs.map(({ id, label }) => (
          <Link
            key={id}
            href={`/clients/${clientId}?tab=${id}`}
            aria-current={id === tab ? "page" : undefined}
            className="-mb-px rounded-t-sm border-b-2 border-transparent px-3 py-2.5 text-sm whitespace-nowrap text-muted-foreground outline-none hover:text-heading focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset aria-[current=page]:border-primary aria-[current=page]:font-medium aria-[current=page]:text-heading"
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-6">
        <TabContent client={client} />
      </div>
    </>
  )
}
