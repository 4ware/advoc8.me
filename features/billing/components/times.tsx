"use client"

import * as React from "react"
import { PlusIcon } from "lucide-react"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { TimeForm } from "@/features/billing/components/time-form"
import { TimeItems, TimeSums } from "@/features/billing/components/time-items"
import { TimerActions, TimerClock } from "@/features/billing/components/timer-parts"
import { useTimers, useTimes } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { useColleagues } from "@/features/clients/hooks/use-clients"

function TimerPanel() {
  const { data, error } = useTimers()
  return (
    <Panel title="Meine Timer">
      {error ? (
        <div className="p-5">
          <FormMessage>{getBillingErrorMessage(error)}</FormMessage>
        </div>
      ) : !data ? (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      ) : data.timers.length ? (
        <ul aria-label="Meine Timer">
          {data.timers.map((timer) => (
            <li
              key={timer.caseId}
              className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5 text-sm first:border-t-0"
            >
              <div className="min-w-0">
                <p>
                  <span className="text-muted-foreground">{timer.caseReference}</span>{" "}
                  <TextLink href={`/cases/${timer.caseId}?tab=billing`}>{timer.caseTitle}</TextLink>
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  {timer.isRunning ? "Läuft" : "Angehalten"} ·{" "}
                  <TimerClock key={data.readAt} timer={timer} readAt={data.readAt} />
                </p>
              </div>
              <TimerActions caseId={timer.caseId} timer={timer} readAt={data.readAt} />
            </li>
          ))}
        </ul>
      ) : (
        <PanelEmpty>
          Kein Timer aktiv. Sie starten ihn in der Akte unter „Zeiten und Abrechnung“.
        </PanelEmpty>
      )}
    </Panel>
  )
}

const timeStates = ["unbilled", "billed", "unassigned"] as const

/** All recorded times of the Kanzlei; starts with the user's own. */
export function Times({ userId }: { userId: string }) {
  const [person, setPerson] = React.useState(userId)
  const [state, setState] = React.useState("")
  const [isAdding, setIsAdding] = React.useState(false)
  const colleagues = useColleagues()
  const { data, error } = useTimes({
    person: person || undefined,
    state: timeStates.find((value) => value === state),
  })
  return (
    <>
      <PageHeading title="Zeiten" description="Erfasste Tätigkeiten und laufende Timer.">
        <Button className="h-10 px-4" onClick={() => setIsAdding(true)}>
          <PlusIcon aria-hidden="true" />
          Zeit erfassen
        </Button>
      </PageHeading>
      <FormDialog
        title="Zeit erfassen"
        description="Für Tätigkeiten, bei denen kein Timer lief."
        open={isAdding}
        onOpenChange={setIsAdding}
      >
        <TimeForm onDone={() => setIsAdding(false)} />
      </FormDialog>
      <div className="mt-7 flex flex-col gap-5">
        <TimerPanel />
        <Panel
          title="Erfasste Zeiten"
          action={
            <div className="flex flex-wrap gap-2">
              <NativeSelect
                aria-label="Nach Person filtern"
                value={person}
                onChange={(event) => setPerson(event.target.value)}
              >
                <NativeSelectOption value="">Alle Personen</NativeSelectOption>
                <NativeSelectOption value={userId}>Meine Zeiten</NativeSelectOption>
                {(colleagues.data ?? [])
                  .filter((colleague) => colleague.userId !== userId)
                  .map((colleague) => (
                    <NativeSelectOption key={colleague.userId} value={colleague.userId}>
                      {colleague.name}
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
              <NativeSelect
                aria-label="Nach Abrechnung filtern"
                value={state}
                onChange={(event) => setState(event.target.value)}
              >
                <NativeSelectOption value="">Alle Zeiten</NativeSelectOption>
                <NativeSelectOption value="unbilled">Noch abzurechnen</NativeSelectOption>
                <NativeSelectOption value="billed">In Rechnung oder Entwurf</NativeSelectOption>
                <NativeSelectOption value="unassigned">Ohne Akte</NativeSelectOption>
              </NativeSelect>
            </div>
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
            <PanelEmpty>Keine Zeiten gefunden.</PanelEmpty>
          )}
        </Panel>
      </div>
    </>
  )
}
