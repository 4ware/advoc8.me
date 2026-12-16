"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { useChangeCasePortal } from "@/features/cases/hooks/use-cases"
import { getCaseErrorMessage } from "@/features/cases/lib/case-error"
import { casePortalSchema, type CaseDetail } from "@/features/cases/types/case"
import { useAppForm } from "@/hooks/use-app-form"
import { formatDate } from "@/lib/format-date"

/** Whether the client sees this case in the portal, and what it says there. */
export function CasePortal({ item }: { item: CaseDetail }) {
  const change = useChangeCasePortal(item.id)
  const { visible, note, noteAt } = item.portal
  const form = useAppForm({
    defaultValues: { visible, note, notify: false },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: casePortalSchema },
    onSubmit: async ({ value, formApi }) => {
      const values = casePortalSchema.parse(value)
      try {
        await change.mutateAsync(values)
      } catch {
        return // Shown through `change.error`.
      }
      // Nobody should send the same notice twice by accident.
      formApi.reset({ ...values, notify: false }, { keepDefaultValues: true })
    },
  })

  return (
    <Panel
      title="Stand für den Mandanten"
      action={
        <Badge variant={visible ? "secondary" : "outline"}>
          {visible ? "Im Portal" : "Nicht im Portal"}
        </Badge>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-5 p-5"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <form.AppField name="visible">
          {(field) => (
            <field.CheckboxField
              label="Im Mandantenportal zeigen"
              description="Der Mandant sieht Aktenzeichen, Bezeichnung, Sachgebiet, Status, zuständige Person und den Text unten. Sachverhalt, Beteiligte, Fristen und Notizen bleiben intern."
            />
          )}
        </form.AppField>
        <form.Subscribe selector={(state) => state.values.visible}>
          {(isVisible) =>
            isVisible ? (
              <>
                <div className="flex flex-col gap-2">
                  <form.AppField name="note">
                    {(field) => (
                      <field.TextareaField label="Was der Mandant wissen soll" rows={4} />
                    )}
                  </form.AppField>
                  {noteAt ? (
                    <p className="text-sm text-muted-foreground">
                      Zuletzt geändert am {formatDate(noteAt)}
                    </p>
                  ) : null}
                </div>
                <form.AppField name="notify">
                  {(field) => (
                    <field.CheckboxField label="Mandant per E-Mail benachrichtigen" />
                  )}
                </form.AppField>
              </>
            ) : null
          }
        </form.Subscribe>
        {change.error ? (
          <FormMessage>{getCaseErrorMessage(change.error)}</FormMessage>
        ) : change.isSuccess ? (
          <FormMessage tone="success">Der Stand ist gespeichert.</FormMessage>
        ) : null}
        <form.AppForm>
          <form.SubmitButton className="w-auto self-start px-4">Stand speichern</form.SubmitButton>
        </form.AppForm>
      </form>
    </Panel>
  )
}
