import type { Timer } from "@/features/billing/types/billing"

/** `1:05:09` for 3909 seconds. */
export function formatClock(seconds: number) {
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${Math.floor(seconds / 3600)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`
}

/** A running timer goes on from what the server said when it was asked. */
export const getSeconds = ({ seconds, isRunning }: Timer, readAt: number, now: number) =>
  seconds + (isRunning ? Math.max(0, Math.floor((now - readAt) / 1000)) : 0)

/** Started minutes count; a timer stopped at once is still one minute. */
export const toMinutes = (seconds: number) =>
  Math.min(Math.max(1, Math.ceil(seconds / 60)), 24 * 60)
