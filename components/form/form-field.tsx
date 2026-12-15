"use client"

import * as React from "react"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { useFieldContext } from "@/components/form/form-context"

type ControlProps = {
  id: string
  name: string
  value: string
  "aria-invalid": boolean
  "aria-describedby": string | undefined
  onBlur: () => void
  onChange: (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => void
}

/** Label and error message around an input bound to the current form field. */
export function FormField({
  label,
  action,
  children,
}: {
  label: string
  /** Shown opposite the label, e.g. a "Passwort vergessen?" link. */
  action?: React.ReactNode
  children: (props: ControlProps) => React.ReactNode
}) {
  const field = useFieldContext<string>()
  const id = React.useId()
  const errors = field.state.meta.errors as Array<{ message?: string } | undefined>
  const invalid = errors.length > 0

  return (
    <Field data-invalid={invalid} className="gap-2">
      <div className="flex items-center justify-between gap-4">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {action}
      </div>
      {children({
        id,
        name: field.name,
        value: field.state.value,
        "aria-invalid": invalid,
        "aria-describedby": invalid ? `${id}-error` : undefined,
        onBlur: field.handleBlur,
        onChange: (event) => field.handleChange(event.target.value),
      })}
      <FieldError id={`${id}-error`} errors={errors.slice(0, 1)} />
    </Field>
  )
}
