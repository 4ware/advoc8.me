"use client"

import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { RatesForm } from "@/features/billing/components/rates-form"
import { useClientRates, useSaveClientRates } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import type { ClientDetail } from "@/features/clients/types/client"

/** What an hour costs this client, by the position of who works. */
export function ClientRatesPanel({ client }: { client: ClientDetail }) {
  const { data, error } = useClientRates(client.id)
  const save = useSaveClientRates(client.id)
  return (
    <Panel title="Stundensätze">
      {error ? (
        <div className="p-5">
          <FormMessage>{getBillingErrorMessage(error)}</FormMessage>
        </div>
      ) : data ? (
        <RatesForm
          {...data}
          description="Netto je Stunde. Gilt für neue Zeiten in allen Akten des Mandanten, für die kein eigener Satz vereinbart ist. Leere Felder übernehmen den üblichen Satz der Kanzlei."
          canApply
          save={save}
        />
      ) : (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      )}
    </Panel>
  )
}
