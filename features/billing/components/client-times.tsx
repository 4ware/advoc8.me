"use client"

import * as React from "react"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { TimeForm } from "@/features/billing/components/time-form"
import { TimeItems, TimeSums } from "@/features/billing/components/time-items"
import { useTimes } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import { FormDialog } from "@/features/clients/components/form-dialog"
import type { ClientDetail } from "@/features/clients/types/client"

/** All times of a client, in its cases and without one. */
export function ClientTimesPanel({ client }: { client: ClientDetail }) {
  const { data, error } = useTimes({ clientId: client.id })
  const [isAdding, setIsAdding] = React.useState(false)
  return (
    <Panel
      title="Zeiten"
      action={
        <Button variant="outline" size="sm" onClick={() => setIsAdding(true)}>
          Zeit erfassen
        </Button>
      }
    >
      {error ? (
        <div className="p-5">
          <FormMessage>{getBillingErrorMessage(error)}</FormMessage>
        </div>
      ) : !data ? (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      ) : data.entries.length ? (
        <>
          <TimeItems entries={data.entries} />
          <div className="border-t px-5 py-3.5">
            <TimeSums data={data} />
          </div>
        </>
      ) : (
        <PanelEmpty>Noch keine Zeiten erfasst.</PanelEmpty>
      )}
      <FormDialog
        title="Zeit erfassen"
        description={`Für ${client.name}, mit oder ohne Akte.`}
        open={isAdding}
        onOpenChange={setIsAdding}
      >
        <TimeForm clientId={client.id} onDone={() => setIsAdding(false)} />
      </FormDialog>
    </Panel>
  )
}
