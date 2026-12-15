"use client"

import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { RatesForm } from "@/features/billing/components/rates-form"
import {
  useOrganizationRates,
  useSaveOrganizationRates,
} from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"

/** The usual rates of the Kanzlei, by the position of who works. */
export function OrganizationRatesPanel() {
  const { data, error } = useOrganizationRates()
  const save = useSaveOrganizationRates()
  return (
    <Panel title="Übliche Stundensätze">
      {error ? (
        <div className="p-5">
          <FormMessage>{getBillingErrorMessage(error)}</FormMessage>
        </div>
      ) : data ? (
        <RatesForm
          rates={data}
          description="Netto je Stunde. Gilt für neue Zeiten, wenn weder in der Akte noch beim Mandanten ein anderer Satz hinterlegt ist. Bereits erfasste Zeiten bleiben unverändert."
          save={save}
        />
      ) : (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      )}
    </Panel>
  )
}
