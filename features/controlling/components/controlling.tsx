"use client"

import { FileTextIcon } from "lucide-react"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { TabLinks } from "@/components/tab-links"
import { Button } from "@/components/ui/button"
import { PeriodPicker } from "@/features/controlling/components/period-picker"
import { ProfitabilityView } from "@/features/controlling/components/profitability-view"
import { ReceivablesView } from "@/features/controlling/components/receivables-view"
import { RevenueView } from "@/features/controlling/components/revenue-view"
import { StatisticsView } from "@/features/controlling/components/statistics-view"
import { TimeView } from "@/features/controlling/components/time-view"
import { UtilizationView } from "@/features/controlling/components/utilization-view"
import { useDownloadReport } from "@/features/controlling/hooks/use-controlling"
import { getControllingErrorMessage } from "@/features/controlling/lib/controlling-error"
import { controllingTabs, getViewHref, type View } from "@/features/controlling/lib/view"
import { formatDate } from "@/lib/format-date"

function Content({ view: { tab, range }, today }: { view: View; today: string }) {
  switch (tab) {
    case "revenue":
      return <RevenueView range={range} />
    case "utilization":
      return <UtilizationView range={range} />
    case "receivables":
      return <ReceivablesView today={today} />
    case "profitability":
      return <ProfitabilityView range={range} />
    case "time":
      return <TimeView range={range} />
    case "statistics":
      return <StatisticsView range={range} />
  }
}

/** Figures of the Kanzlei, for owners and admins. */
export function Controlling({ view, today }: { view: View; today: string }) {
  const report = useDownloadReport(view.range)
  return (
    <>
      <PageHeading
        title="Controlling"
        description="Umsatz, Auslastung und Rentabilität Ihrer Kanzlei."
      >
        <Button
          variant="outline"
          className="h-10 px-4"
          disabled={report.isPending}
          onClick={() => report.mutate()}
        >
          <FileTextIcon aria-hidden="true" />
          {report.isPending ? "Bericht wird erstellt …" : "Bericht als PDF"}
        </Button>
      </PageHeading>
      {report.error ? (
        <div className="mt-5">
          <FormMessage>{getControllingErrorMessage(report.error)}</FormMessage>
        </div>
      ) : null}
      <TabLinks
        label="Controlling"
        activeId={view.tab}
        tabs={controllingTabs.map((tab) => ({ ...tab, href: getViewHref({ ...view, tab: tab.id }) }))}
      />
      {view.tab === "receivables" ? (
        <p className="mt-5 text-sm text-muted-foreground">Stand heute, {formatDate(today)}.</p>
      ) : (
        <PeriodPicker view={view} today={today} />
      )}
      <div className="mt-5">
        <Content view={view} today={today} />
      </div>
    </>
  )
}
