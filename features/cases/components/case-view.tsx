"use client"

import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { TabLinks } from "@/components/tab-links"
import { TextLink } from "@/components/text-link"
import { CaseBilling } from "@/features/billing/components/case-billing"
import { CaseDocuments } from "@/features/cases/components/case-documents"
import { CaseHistory } from "@/features/cases/components/case-history"
import { CaseNotes } from "@/features/cases/components/case-notes"
import { CaseOverview } from "@/features/cases/components/case-overview"
import { CaseParties } from "@/features/cases/components/case-parties"
import { CaseStatusActions } from "@/features/cases/components/case-status-actions"
import { CaseStatusBadge } from "@/features/cases/components/case-status-badge"
import { CaseTasks } from "@/features/cases/components/case-tasks"
import { useCase } from "@/features/cases/hooks/use-cases"
import { getCaseErrorMessage } from "@/features/cases/lib/case-error"
import { caseTabs, type CaseTab } from "@/features/cases/lib/tabs"
import { legalAreaLabels, type CaseDetail } from "@/features/cases/types/case"
import { ConflictStatusBadge } from "@/features/clients/components/status-badges"
import { VersionList } from "@/features/versions/components/version-list"
import { formatDate } from "@/lib/format-date"

const tabContents = {
  overview: CaseOverview,
  parties: CaseParties,
  tasks: CaseTasks,
  documents: CaseDocuments,
  billing: CaseBilling,
  notes: CaseNotes,
  history: CaseHistory,
  versions: ({ item }: { item: CaseDetail }) => <VersionList entity="case" entityId={item.id} />,
}

/** Everything about one case, split into sections with their own address. */
export function CaseView({ caseId, tab }: { caseId: string; tab: CaseTab }) {
  const { data: item, error, isPending } = useCase(caseId)
  const TabContent = tabContents[tab]

  if (!item) {
    return (
      <div className="flex flex-col items-start gap-4">
        {isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Akte wird geladen …
          </p>
        ) : (
          <FormMessage>{getCaseErrorMessage(error)}</FormMessage>
        )}
        <TextLink href="/cases">Zurück zu allen Akten</TextLink>
      </div>
    )
  }

  return (
    <>
      <PageHeading
        title={item.data.title}
        description={
          <div className="flex flex-wrap items-center gap-2">
            Akte {item.reference}
            <CaseStatusBadge status={item.status} />
            <TextLink href={`/clients/${item.clientId}?tab=cases`}>{item.clientName}</TextLink>
            <span>{legalAreaLabels[item.data.area]}</span>
            <span>{item.responsible ?? "Nicht zugewiesen"}</span>
            {item.closedOn ? <span>Abgeschlossen am {formatDate(item.closedOn)}</span> : null}
          </div>
        }
      >
        <CaseStatusActions item={item} />
      </PageHeading>
      {item.conflictStatus === "clear" ? null : (
        <p className="mt-5 flex flex-wrap items-center gap-2 text-sm">
          <ConflictStatusBadge status={item.conflictStatus} />
          <TextLink href={`/clients/${item.clientId}?tab=conflicts`}>
            Konfliktprüfung ansehen
          </TextLink>
        </p>
      )}
      <TabLinks
        label="Bereiche der Akte"
        tabs={caseTabs.map((entry) => ({
          ...entry,
          href: `/cases/${caseId}?tab=${entry.id}`,
        }))}
        activeId={tab}
      />
      <div className="mt-6">
        <TabContent item={item} />
      </div>
    </>
  )
}
