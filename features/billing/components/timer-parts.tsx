"use client"

import * as React from "react"
import { PauseIcon, PlayIcon } from "lucide-react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import { TimeForm } from "@/features/billing/components/time-form"
import { useChangeTimer } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import { formatClock, getSeconds, toMinutes } from "@/features/billing/lib/clock"
import type { Timer } from "@/features/billing/types/billing"
import { FormDialog } from "@/features/clients/components/form-dialog"

/** Ticks while the timer runs. Hidden from screen readers, which would read every second. */
export function TimerClock({ timer, readAt }: { timer: Timer; readAt: number }) {
  const [now, setNow] = React.useState(readAt)
  React.useEffect(() => {
    if (!timer.isRunning) return
    const interval = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [timer.isRunning])
  return (
    <span role="timer" aria-live="off" className="tabular-nums">
      {formatClock(getSeconds(timer, readAt, now))}
    </span>
  )
}

/** Start, pause, book and discard; without a timer only the start. */
export function TimerActions({
  caseId,
  timer,
  readAt,
  canStart = true,
}: {
  caseId: string
  timer: Timer | undefined
  readAt: number
  canStart?: boolean
}) {
  const change = useChangeTimer(caseId)
  const [bookedMinutes, setBookedMinutes] = React.useState<number | null>(null)
  const [isDiscarding, setIsDiscarding] = React.useState(false)

  const book = () => {
    if (!timer) return
    setBookedMinutes(toMinutes(getSeconds(timer, readAt, Date.now())))
    // Writing the description shouldn't count as well.
    if (timer.isRunning) change.mutate("pause")
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {timer?.isRunning ? (
          <Button variant="outline" disabled={change.isPending} onClick={() => change.mutate("pause")}>
            <PauseIcon aria-hidden="true" />
            Pausieren
          </Button>
        ) : canStart ? (
          <Button
            variant={timer ? "outline" : "default"}
            disabled={change.isPending}
            onClick={() => change.mutate("start")}
          >
            <PlayIcon aria-hidden="true" />
            {timer ? "Fortsetzen" : "Timer starten"}
          </Button>
        ) : null}
        {timer ? (
          <>
            <Button onClick={book}>Zeit buchen</Button>
            <Button variant="ghost" onClick={() => setIsDiscarding(true)}>
              Verwerfen
            </Button>
          </>
        ) : null}
      </div>
      {change.error && !isDiscarding ? (
        <FormMessage>{getBillingErrorMessage(change.error)}</FormMessage>
      ) : null}
      <FormDialog
        title="Zeit buchen"
        description="Der Timer ist angehalten. Sie können die Dauer noch anpassen."
        open={bookedMinutes !== null}
        onOpenChange={(open) => (open ? null : setBookedMinutes(null))}
      >
        {bookedMinutes === null ? null : (
          <TimeForm
            caseId={caseId}
            timerMinutes={bookedMinutes}
            onDone={() => setBookedMinutes(null)}
          />
        )}
      </FormDialog>
      <ConfirmDialog
        title="Timer verwerfen?"
        description="Die gemessene Zeit geht verloren."
        confirmLabel="Verwerfen"
        error={change.error ? getBillingErrorMessage(change.error) : undefined}
        isPending={change.isPending}
        open={isDiscarding}
        onOpenChange={setIsDiscarding}
        onConfirm={() =>
          change.mutate("discard", { onSuccess: () => setIsDiscarding(false) })
        }
      />
    </>
  )
}
