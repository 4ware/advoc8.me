"use client"

import type * as React from "react"
import { FormField } from "@/components/form/form-field"
import { Textarea } from "@/components/ui/textarea"

export function TextareaField({
  label,
  ...props
}: { label: string } & Pick<React.ComponentProps<"textarea">, "rows" | "placeholder" | "className">) {
  return (
    <FormField label={label}>{(control) => <Textarea {...props} {...control} />}</FormField>
  )
}
