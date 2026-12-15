"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { formatRange } from "@/features/controlling/lib/describe"
import { getRange, periodLabels, periods, type Period } from "@/features/controlling/lib/period"
import { getViewHref, type View } from "@/features/controlling/lib/view"
import { rangeSchema } from "@/features/controlling/types/controlling"

/** The period is part of the address, so it stays when the tab changes. */
export function PeriodPicker({ view, today }: { view: View; today: string }) {
  const router = useRouter()
  const [isInvalid, setIsInvalid] = React.useState(false)

  function choose(period: Period) {
    setIsInvalid(false)
    const range = period === "custom" ? view.range : getRange(period, today)
    router.push(getViewHref({ ...view, period, range }))
  }
  return (
    <div className="mt-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <NativeSelect
          aria-label="Zeitraum"
          value={view.period}
          onChange={(event) => choose(event.target.value as Period)}
        >
          {periods.map((period) => (
            <NativeSelectOption key={period} value={period}>
              {periodLabels[period]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {view.period === "custom" ? (
          <form
            // New values from the address replace what was typed.
            key={`${view.range.from}-${view.range.to}`}
            noValidate
            className="flex flex-wrap items-center gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              const range = rangeSchema.safeParse(
                Object.fromEntries(new FormData(event.currentTarget))
              )
              setIsInvalid(!range.success)
              if (range.success) router.push(getViewHref({ ...view, range: range.data }))
            }}
          >
            <Input
              type="date"
              name="from"
              aria-label="Von"
              className="w-auto bg-card"
              defaultValue={view.range.from}
            />
            <Input
              type="date"
              name="to"
              aria-label="Bis"
              className="w-auto bg-card"
              defaultValue={view.range.to}
            />
            <Button type="submit" variant="outline">
              Anwenden
            </Button>
          </form>
        ) : view.period === "all" ? null : (
          <p className="text-sm text-muted-foreground">{formatRange(view.range)}</p>
        )}
      </div>
      {isInvalid ? (
        <FormMessage>Bitte geben Sie zwei Daten ein. Das Ende darf nicht vor dem Beginn liegen.</FormMessage>
      ) : null}
    </div>
  )
}
