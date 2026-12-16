"use client"

import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { TabLinks } from "@/components/tab-links"
import { TextLink } from "@/components/text-link"
import { ClientRatesPanel } from "@/features/billing/components/client-rates"
import { ClientTimesPanel } from "@/features/billing/components/client-times"
import { ClientCases } from "@/features/clients/components/client-cases"
import { ClientConflicts } from "@/features/clients/components/client-conflicts"
import { ClientContacts } from "@/features/clients/components/client-contacts"
import { ClientDocuments } from "@/features/clients/components/client-documents"
import { ClientHistory } from "@/features/clients/components/client-history"
import { ClientMasterData } from "@/features/clients/components/client-master-data"
import { ClientPortal } from "@/features/clients/components/client-portal"
import { ClientPrivacy } from "@/features/clients/components/client-privacy"
import { ClientTasks } from "@/features/clients/components/client-tasks"
import { MandateActions } from "@/features/clients/components/mandate-actions"
import {
  ClientStatusBadge,
  ConflictStatusBadge,
} from "@/features/clients/components/status-badges"
import { useClient } from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { clientTabs, type ClientTab } from "@/features/clients/lib/tabs"
import type { ClientDetail } from "@/features/clients/types/client"
import { VersionList } from "@/features/versions/components/version-list"

const tabContents = {
  data: ClientMasterData,
  contacts: ClientContacts,
  history: ClientHistory,
  cases: ClientCases,
  tasks: ClientTasks,
  times: ClientTimesPanel,
  rates: ClientRatesPanel,
  documents: ClientDocuments,
  conflicts: ClientConflicts,
  portal: ClientPortal,
  versions: ({ client }: { client: ClientDetail }) => (
    <VersionList entity="client" entityId={client.id} />
  ),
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
      <TabLinks
        label="Bereiche des Mandanten"
        tabs={clientTabs.map((entry) => ({
          ...entry,
          href: `/clients/${clientId}?tab=${entry.id}`,
        }))}
        activeId={tab}
      />
      <div className="mt-6">
        <TabContent client={client} />
      </div>
    </>
  )
}
