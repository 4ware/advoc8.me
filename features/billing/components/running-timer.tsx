"use client"

import Link from "next/link"
import { TimerClock } from "@/features/billing/components/timer-parts"
import { useTimers } from "@/features/billing/hooks/use-billing"

/** Keeps the running timer in sight on every page. */
export function RunningTimer() {
  const { data } = useTimers()
  const timer = data?.timers.find(({ isRunning }) => isRunning)
  if (!data || !timer) return null
  return (
    <Link
      href={`/cases/${timer.caseId}?tab=billing`}
      aria-label={`Timer läuft für Akte ${timer.caseReference}`}
      title={timer.caseTitle}
      className="flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span aria-hidden="true" className="size-2 rounded-full bg-destructive" />
      <span className="max-[420px]:hidden">{timer.caseReference}</span>
      <TimerClock key={data.readAt} timer={timer} readAt={data.readAt} />
    </Link>
  )
}
