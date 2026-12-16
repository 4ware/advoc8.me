"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import {
  calculateDeadline,
  calculationSchema,
  deadlinePresets,
  formatPeriod,
  periodUnitLabels,
  periodUnits,
  type Calculation,
} from "@/features/tasks/lib/deadline-calculator"
import { federalStateLabels, federalStates } from "@/features/tasks/lib/holidays"
import { formatDate } from "@/lib/format-date"

type Preset = (typeof deadlinePresets)[number]

/** "Ends on …", and why it isn't the day one would expect. */
export function CalculationResult({ calculation }: { calculation: Calculation }) {
  const { dueOn, periodEnd, movedBecause } = calculateDeadline(calculation)
  const { eventOn, state } = calculation
  return (
    <p className="text-sm">
      {formatPeriod(calculation)} ab {formatDate(eventOn)}: Fristende am{" "}
      <strong>{formatDate(dueOn)}</strong>.
      {movedBecause
        ? ` Der ${formatDate(periodEnd)} ist kein Werktag (${movedBecause}), daher endet die Frist am nächsten Werktag.`
        : ""}{" "}
      Feiertage: {state ? federalStateLabels[state] : "nur bundesweite"}.
    </p>
  )
}

/** Suggests the end of a deadline; taking it over is up to the user. */
export function DeadlineCalculator({
  initial,
  onCalculate,
}: {
  /** `eventOn` may be empty as long as it is unknown. */
  initial: Calculation | null
  onCalculate: (calculation: Calculation, preset: Preset | undefined) => void
}) {
  const id = React.useId()
  const [presetId, setPresetId] = React.useState("")
  const [eventOn, setEventOn] = React.useState(initial?.eventOn ?? "")
  const [amount, setAmount] = React.useState(String(initial?.amount ?? ""))
  const [unit, setUnit] = React.useState<string>(initial?.unit ?? "weeks")
  const [state, setState] = React.useState<string>(initial?.state ?? "")
  const [error, setError] = React.useState<string>()
  const preset = deadlinePresets.find((entry) => entry.id === presetId)

  const choosePreset = (value: string) => {
    setPresetId(value)
    const chosen = deadlinePresets.find((entry) => entry.id === value)
    if (!chosen) return
    setAmount(String(chosen.amount))
    setUnit(chosen.unit)
  }

  const calculate = () => {
    const result = calculationSchema.safeParse({ eventOn, amount: Number(amount), unit, state })
    setError(result.error?.issues[0].message)
    if (result.success) onCalculate(result.data, preset)
  }

  return (
    <div className="grid gap-5 rounded-md bg-muted/40 p-4 sm:col-span-2 sm:grid-cols-2">
      <Field className="gap-2 sm:col-span-2">
        <FieldLabel htmlFor={`${id}-preset`}>Vorlage</FieldLabel>
        <NativeSelect
          id={`${id}-preset`}
          className="w-full"
          value={presetId}
          onChange={(event) => choosePreset(event.target.value)}
        >
          <NativeSelectOption value="">Eigene Dauer</NativeSelectOption>
          {deadlinePresets.map((entry) => (
            <NativeSelectOption key={entry.id} value={entry.id}>
              {entry.title} ({entry.basis})
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <Field className="gap-2">
        <FieldLabel htmlFor={`${id}-event`}>Zustellung oder Ereignis am</FieldLabel>
        <Input
          id={`${id}-event`}
          type="date"
          className="h-10"
          value={eventOn}
          onChange={(event) => setEventOn(event.target.value)}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field className="gap-2">
          <FieldLabel htmlFor={`${id}-amount`}>Dauer</FieldLabel>
          <Input
            id={`${id}-amount`}
            type="number"
            min={1}
            className="h-10"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value)
              setPresetId("")
            }}
          />
        </Field>
        <Field className="gap-2">
          <FieldLabel htmlFor={`${id}-unit`}>Einheit</FieldLabel>
          <NativeSelect
            id={`${id}-unit`}
            className="w-full"
            value={unit}
            onChange={(event) => {
              setUnit(event.target.value)
              setPresetId("")
            }}
          >
            {periodUnits.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {periodUnitLabels[value]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field className="gap-2">
        <FieldLabel htmlFor={`${id}-state`}>Feiertage am Gerichtsort</FieldLabel>
        <NativeSelect
          id={`${id}-state`}
          className="w-full"
          value={state}
          onChange={(event) => setState(event.target.value)}
        >
          <NativeSelectOption value="">Nur bundesweite</NativeSelectOption>
          {federalStates.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {federalStateLabels[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      <div className="flex items-end">
        <Button type="button" variant="outline" className="h-10 px-4" onClick={calculate}>
          Frist berechnen
        </Button>
      </div>
      {error ? (
        <div className="sm:col-span-2">
          <FieldError>{error}</FieldError>
        </div>
      ) : null}
    </div>
  )
}
