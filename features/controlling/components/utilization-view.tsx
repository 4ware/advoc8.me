"use client"

import * as React from "react"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { CapacityForm } from "@/features/controlling/components/capacity-form"
import { FigureTable } from "@/features/controlling/components/figure-table"
import { Figures, Note } from "@/features/controlling/components/figures"
import { QueryContent } from "@/features/controlling/components/query-panel"
import { UtilizationBars } from "@/features/controlling/components/utilization-bars"
import { useUtilization } from "@/features/controlling/hooks/use-controlling"
import { formatHours, moneyOrDash, percentOrDash } from "@/features/controlling/lib/describe"
import { getBillableShare, getUtilization, sum } from "@/features/controlling/lib/figures"
import { toEuros, toHours } from "@/features/controlling/lib/to-csv-value"
import type { Person, Range } from "@/features/controlling/types/controlling"
import { positionLabels } from "@/features/team/types/team"

const hasTarget = (person: Person): person is Person & { targetMinutes: number } =>
  Boolean(person.targetMinutes)
const toPosition = ({ position }: Person) =>
  position ? positionLabels[position] : "Nicht mehr im Team"

function EditCapacity({ person, userId }: { person: Person; userId: string }) {
  const [isOpen, setIsOpen] = React.useState(false)
  return (
    <>
      <Button
        variant="outline"
        aria-label={`Stunden und Kosten von ${person.name} bearbeiten`}
        onClick={() => setIsOpen(true)}
      >
        Bearbeiten
      </Button>
      <FormDialog
        title={person.name}
        description="Nur für das Controlling und nur für Inhaber und Administration sichtbar."
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <CapacityForm userId={userId} capacity={person} onDone={() => setIsOpen(false)} />
      </FormDialog>
    </>
  )
}

export function UtilizationView({ range }: { range: Range }) {
  const query = useUtilization(range)
  return (
    <QueryContent query={query}>
      {({ people }) => {
        const measured = people.filter(hasTarget)
        const missing = people.filter(
          ({ position, weeklyMinutes }) => position && weeklyMinutes === null
        ).length
        const all = {
          minutes: sum(people, (person) => person.minutes),
          billableMinutes: sum(people, (person) => person.billableMinutes),
        }
        return (
          <>
            <Figures
              label="Auslastung"
              figures={[
                {
                  label: "Auslastung",
                  // Only people with weekly hours, on both sides.
                  value: percentOrDash(
                    getUtilization({
                      minutes: sum(measured, (person) => person.minutes),
                      targetMinutes: sum(measured, (person) => person.targetMinutes),
                    })
                  ),
                  note: missing
                    ? `${missing} ${missing === 1 ? "Person" : "Personen"} ohne Wochenstunden nicht eingerechnet`
                    : "Erfasste Zeit im Verhältnis zur Sollzeit",
                },
                { label: "Erfasste Zeit", value: formatHours(all.minutes) },
                {
                  label: "Davon abrechenbar",
                  value: formatHours(all.billableMinutes),
                  note: all.minutes ? percentOrDash(getBillableShare(all)) : null,
                },
              ]}
            />
            <Panel title="Auslastung je Person">
              {measured.length ? (
                <UtilizationBars people={measured} />
              ) : (
                <PanelEmpty>
                  {missing
                    ? "Hinterlegen Sie unten die Wochenstunden, um die Auslastung zu sehen."
                    : "In diesem Zeitraum liegen keine Arbeitstage."}
                </PanelEmpty>
              )}
            </Panel>
            <Note>
              Die Sollzeit zählt Montag bis Freitag bis heute ohne bundesweite Feiertage, bei neuen
              Teammitgliedern ab dem Beitritt. Urlaub, Krankheit und regionale Feiertage sind nicht
              abgezogen.
            </Note>
            <FigureTable
              title="Stunden je Person"
              rows={people}
              getKey={({ userId, name }) => userId ?? name}
              fileName={`Auslastung ${range.from} bis ${range.to}`}
              empty="Noch niemand im Team."
              columns={[
                {
                  label: "Person",
                  isText: true,
                  cell: (person) => (
                    <>
                      {person.name}
                      <span className="block text-muted-foreground">{toPosition(person)}</span>
                    </>
                  ),
                  csv: ({ name }) => name,
                  total: "Gesamt",
                },
                {
                  label: "Sollzeit",
                  csvLabel: "Sollzeit in Stunden",
                  cell: ({ targetMinutes }) =>
                    targetMinutes === null ? "–" : formatHours(targetMinutes),
                  csv: ({ targetMinutes }) => toHours(targetMinutes),
                },
                {
                  label: "Erfasst",
                  csvLabel: "Erfasst in Stunden",
                  cell: ({ minutes }) => formatHours(minutes),
                  csv: ({ minutes }) => toHours(minutes),
                  total: formatHours(all.minutes),
                },
                {
                  label: "Abrechenbar",
                  csvLabel: "Abrechenbar in Stunden",
                  cell: ({ billableMinutes }) => formatHours(billableMinutes),
                  csv: ({ billableMinutes }) => toHours(billableMinutes),
                  total: formatHours(all.billableMinutes),
                },
                {
                  label: "Auslastung",
                  csvLabel: "Auslastung in %",
                  cell: (person) => percentOrDash(getUtilization(person)),
                  csv: getUtilization,
                },
                {
                  label: "Kosten je Std.",
                  csvLabel: "Kosten je Stunde in €",
                  cell: ({ hourlyCost }) => moneyOrDash(hourlyCost),
                  csv: ({ hourlyCost }) => toEuros(hourlyCost),
                },
                {
                  label: "Angaben",
                  cell: (person) =>
                    person.userId && person.position ? (
                      <EditCapacity person={person} userId={person.userId} />
                    ) : null,
                },
              ]}
            />
          </>
        )
      }}
    </QueryContent>
  )
}
