"use client"

import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { TabLinks } from "@/components/tab-links"
import { TextLink } from "@/components/text-link"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { PortalDocuments } from "@/features/portal/components/portal-documents"
import { PortalIntake } from "@/features/portal/components/portal-intake"
import { PortalInvoices } from "@/features/portal/components/portal-invoices"
import { PortalMessages } from "@/features/portal/components/portal-messages"
import { PortalOverview } from "@/features/portal/components/portal-overview"
import { PortalOwnData } from "@/features/portal/components/portal-own-data"
import { usePortal } from "@/features/portal/hooks/use-portal"
import { getTabLinks, portalHref, type PortalTab } from "@/features/portal/lib/tabs"
import type { PortalClient } from "@/features/portal/types/portal"

const tabContents = {
  overview: PortalOverview,
  intake: PortalIntake,
  messages: PortalMessages,
  documents: PortalDocuments,
  invoices: PortalInvoices,
  data: PortalOwnData,
}

/** For people with several mandates or law firms. */
function ClientSwitch({ clients, activeId }: { clients: PortalClient[]; activeId: string }) {
  return (
    <nav aria-label="Ihre Mandate" className="mt-5">
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {clients.map(({ clientId, organizationName, number, name }) => {
          const label = `${organizationName}, ${name} (Nr. ${number})`
          return (
            <li key={clientId}>
              {clientId === activeId ? (
                <span aria-current="true" className="font-medium">
                  {label}
                </span>
              ) : (
                <TextLink href={portalHref(clientId, "overview")}>{label}</TextLink>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** The client's own view of one mandate. */
export function Portal({
  clientId,
  tab = "overview",
}: {
  clientId?: string
  tab?: PortalTab
}) {
  const { data, error, isPending } = usePortal()
  const client = data?.find((entry) => entry.clientId === clientId) ?? data?.[0]
  const TabContent = tabContents[tab]

  if (!data || !client) {
    return (
      <div className="max-w-3xl">
        <PageHeading
          title="Mandantenportal"
          description="Vertraulicher Austausch mit Ihrer Kanzlei."
        />
        <div className="mt-7">
          {error ? (
            <FormMessage>{getClientErrorMessage(error)}</FormMessage>
          ) : (
            <p role="status" className="text-sm text-muted-foreground">
              {isPending
                ? "Ihr Portal wird geladen …"
                : "Zurzeit hat Sie keine Kanzlei freigeschaltet."}
            </p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-3xl">
      <PageHeading
        title={client.organizationName}
        description={`Mandant Nr. ${client.number}${client.responsible ? ` · Zuständig: ${client.responsible}` : ""}`}
      />
      {data.length > 1 ? <ClientSwitch clients={data} activeId={client.clientId} /> : null}
      <TabLinks label="Bereiche des Portals" tabs={getTabLinks(client)} activeId={tab} />
      <div className="mt-6">
        {error ? (
          <div className="mb-5">
            <FormMessage>
              Die Anzeige ist nicht aktuell. {getClientErrorMessage(error)}
            </FormMessage>
          </div>
        ) : null}
        <TabContent key={client.clientId} client={client} />
      </div>
    </div>
  )
}
