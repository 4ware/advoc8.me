"use client"

import * as React from "react"
import { Field, FieldLabel } from "@/components/ui/field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { useCases } from "@/features/cases/hooks/use-cases"

/** Chooses one of the client's cases; optional, and hidden without a client. */
export function CaseSelect({
  clientId,
  value,
  onChange,
}: {
  clientId: string
  value: string
  onChange: (caseId: string) => void
}) {
  const id = React.useId()
  const { data, isError } = useCases({ clientId }, Boolean(clientId))
  if (!clientId) return null
  // The list may still be the one of the client chosen before.
  const cases = (data?.cases ?? []).filter((item) => item.clientId === clientId)
  return (
    <Field className="gap-2">
      <FieldLabel htmlFor={id}>Akte (optional)</FieldLabel>
      <NativeSelect
        id={id}
        className="w-full"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <NativeSelectOption value="">Keine Akte</NativeSelectOption>
        {cases.map(({ id: caseId, reference, title, status }) => (
          <NativeSelectOption key={caseId} value={caseId}>
            {reference} {title}
            {status === "closed" ? " (abgeschlossen)" : ""}
          </NativeSelectOption>
        ))}
        {value && !cases.some((item) => item.id === value) ? (
          <NativeSelectOption value={value}>
            {data || isError ? "Bisherige Akte" : "Wird geladen …"}
          </NativeSelectOption>
        ) : null}
      </NativeSelect>
      {isError ? (
        <p role="alert" className="text-xs text-destructive">
          Die Akten konnten nicht geladen werden.
        </p>
      ) : null}
    </Field>
  )
}
