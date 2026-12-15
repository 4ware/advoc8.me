"use client"

import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { CaseItems } from "@/features/cases/components/case-items"
import { useCaseSummary } from "@/features/cases/hooks/use-cases"
import { getCaseErrorMessage } from "@/features/cases/lib/case-error"

export function RecentCasesPanel() {
  const { data, error } = useCaseSummary()
  return (
    <Panel
      title="Zuletzt bearbeitete Akten"
      action={
        <span className="text-sm">
          <TextLink href="/cases">Alle Akten anzeigen</TextLink>
        </span>
      }
    >
      {error ? (
        <div className="p-5">
          <FormMessage>{getCaseErrorMessage(error)}</FormMessage>
        </div>
      ) : !data ? (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      ) : data.recent.length ? (
        <CaseItems cases={data.recent} />
      ) : (
        <PanelEmpty>Noch keine Akten.</PanelEmpty>
      )}
    </Panel>
  )
}
