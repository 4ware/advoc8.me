"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { useSaveCapacity } from "@/features/controlling/hooks/use-controlling"
import { getControllingErrorMessage } from "@/features/controlling/lib/controlling-error"
import type { CapacityInput } from "@/features/controlling/types/controlling"
import { capacityFormSchema, toCapacityForm } from "@/features/controlling/types/forms"
import { useAppForm } from "@/hooks/use-app-form"

export function CapacityForm({
  userId,
  capacity,
  onDone,
}: {
  userId: string
  capacity: CapacityInput
  onDone: () => void
}) {
  const save = useSaveCapacity(userId)
  const form = useAppForm({
    defaultValues: toCapacityForm(capacity),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: capacityFormSchema },
    onSubmit: async ({ value }) => {
      try {
        await save.mutateAsync(capacityFormSchema.parse(value))
      } catch {
        return // Shown through `save.error`.
      }
      onDone()
    },
  })
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.AppField name="weeklyHours">
        {(field) => <field.TextField label="Wochenstunden" placeholder="Nicht hinterlegt" />}
      </form.AppField>
      <form.AppField name="hourlyCost">
        {(field) => <field.TextField label="Interne Kosten je Stunde in €" placeholder="Nicht hinterlegt" />}
      </form.AppField>
      <p className="text-sm text-muted-foreground">
        Die Kosten gelten für alle Zeiten dieser Person, auch für bereits erfasste.
      </p>
      {save.error ? <FormMessage>{getControllingErrorMessage(save.error)}</FormMessage> : null}
      <form.AppForm>
        <form.SubmitButton>Speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
