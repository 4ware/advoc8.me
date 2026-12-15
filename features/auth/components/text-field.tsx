"use client"

import type * as React from "react"
import { Input } from "@/components/ui/input"
import { FormField } from "@/features/auth/components/form-field"

export function TextField({
  label,
  ...props
}: { label: string } & Pick<
  React.ComponentProps<"input">,
  "type" | "autoComplete" | "placeholder" | "autoFocus"
>) {
  return (
    <FormField label={label}>
      {(control) => <Input className="h-10" {...props} {...control} />}
    </FormField>
  )
}
