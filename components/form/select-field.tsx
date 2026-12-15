"use client"

import { FormField } from "@/components/form/form-field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

export function SelectField({
  label,
  options,
}: {
  label: string
  options: Array<{ value: string; label: string }>
}) {
  return (
    <FormField label={label}>
      {(control) => (
        <NativeSelect className="w-full" {...control}>
          {options.map((option) => (
            <NativeSelectOption key={option.value} value={option.value}>
              {option.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </FormField>
  )
}
