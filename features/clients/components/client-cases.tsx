"use client"

import { PlusIcon } from "lucide-react"
import Link from "next/link"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { CaseItems } from "@/features/cases/components/case-items"
import { useCases } from "@/features/cases/hooks/use-cases"
import { getCaseErrorMessage } from "@/features/cases/lib/case-error"
import type { ClientDetail } from "@/features/clients/types/client"

export function ClientCases({ client }: { client: ClientDetail }) {
  const { data, error } = useCases({ clientId: client.id })
  return (
    <Panel
      title="Akten"
      action={
        client.status === "ended" ? null : (
          <Button
            variant="outline"
            size="sm"
            render={<Link href={`/cases/new?client=${client.id}`} />}
          >
            <PlusIcon />
            Akte anlegen
          </Button>
        )
      }
    >
      {error ? (
        <div className="p-5">
          <FormMessage>{getCaseErrorMessage(error)}</FormMessage>
        </div>
      ) : !data ? (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      ) : data.cases.length ? (
        <CaseItems cases={data.cases} showClient={false} />
      ) : (
        <PanelEmpty>Noch keine Akten.</PanelEmpty>
      )}
      {data && data.total > data.cases.length ? (
        <p className="border-t px-5 py-3 text-sm text-muted-foreground">
          {data.cases.length} von {data.total} Akten.
        </p>
      ) : null}
    </Panel>
  )
}
