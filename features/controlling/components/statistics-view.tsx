"use client"

import { Panel } from "@/components/panel"
import { activityLabels } from "@/features/billing/types/billing"
import { legalAreaLabels } from "@/features/cases/types/case"
import { BarList } from "@/features/controlling/components/bar-list"
import { Figures } from "@/features/controlling/components/figures"
import { QueryContent } from "@/features/controlling/components/query-panel"
import { useStatistics } from "@/features/controlling/hooks/use-controlling"
import { daysOrDash, formatHours } from "@/features/controlling/lib/describe"
import type { Range } from "@/features/controlling/types/controlling"

export function StatisticsView({ range }: { range: Range }) {
  const query = useStatistics(range)
  return (
    <QueryContent query={query}>
      {(statistics) => (
        <>
          <Figures
            label="Mandate"
            figures={[
              {
                label: "Neue Mandanten",
                value: String(statistics.newClients),
                note: "Ohne Anfragen, nach dem Tag der Anlage",
              },
              { label: "Neue Akten", value: String(statistics.openedCases) },
              { label: "Abgeschlossene Akten", value: String(statistics.closedCases) },
              { label: "Laufende Akten", value: String(statistics.openCases), note: "Stand heute" },
              {
                label: "Mittlere Dauer einer Akte",
                value: daysOrDash(statistics.averageCaseDays),
                note: "Im Zeitraum abgeschlossene Akten",
              },
              {
                label: "Mittlere Zeit bis zur Zahlung",
                value: daysOrDash(statistics.averagePaymentDays),
                note: `${statistics.paidInvoices} im Zeitraum vollständig bezahlte ${statistics.paidInvoices === 1 ? "Rechnung" : "Rechnungen"}`,
              },
            ]}
          />
          <div className="grid items-start gap-5 *:min-w-0 xl:grid-cols-2">
            <Panel title="Neue Akten nach Rechtsgebiet">
              <BarList
                label="Neue Akten nach Rechtsgebiet"
                limit={20}
                bars={statistics.byArea.map(({ area, opened }) => ({
                  key: area,
                  label: legalAreaLabels[area],
                  value: opened,
                  text: String(opened),
                }))}
                empty="In diesem Zeitraum wurde keine Akte angelegt."
              />
            </Panel>
            <Panel title="Zeit nach Tätigkeit">
              <BarList
                label="Zeit nach Tätigkeit"
                limit={20}
                bars={statistics.byActivity.map(({ activity, minutes }) => ({
                  key: activity,
                  label: activityLabels[activity],
                  value: minutes,
                  text: formatHours(minutes),
                }))}
                empty="In diesem Zeitraum sind keine Zeiten erfasst."
              />
            </Panel>
          </div>
        </>
      )}
    </QueryContent>
  )
}
