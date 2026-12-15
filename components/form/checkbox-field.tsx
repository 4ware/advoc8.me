"use client"

import * as React from "react"
import { useFieldContext } from "@/components/form/form-context"
import { Checkbox } from "@/components/ui/checkbox"

export function CheckboxField({
  label,
  description,
}: {
  label: string
  description?: string
}) {
  const field = useFieldContext<boolean>()
  const id = React.useId()

  return (
    <div className="flex items-start gap-3">
      <Checkbox
        id={id}
        className="mt-0.5"
        checked={field.state.value}
        aria-describedby={description ? `${id}-description` : undefined}
        onCheckedChange={(checked) => field.handleChange(checked === true)}
      />
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {description ? (
          <p id={`${id}-description`} className="mt-0.5 text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  )
}
