"use client"

import type * as React from "react"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/form/form-field"

export function TextField({
  label,
  ...props
}: { label: string } & Pick<
  React.ComponentProps<"input">,
  "type" | "autoComplete" | "placeholder" | "autoFocus" | "max"
>) {
  return (
    <FormField label={label}>
      {(control) => <Input className="h-10" {...props} {...control} />}
    </FormField>
  )
}
