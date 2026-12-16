"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { useSendMessage } from "@/features/portal/hooks/use-portal"
import { portalMessageSchema } from "@/features/portal/types/portal"
import { useAppForm } from "@/hooks/use-app-form"

/** `subject` is filled in when answering; give the form a new `key` with it. */
export function PortalMessageForm({
  clientId,
  subject = "",
}: {
  clientId: string
  subject?: string
}) {
  const send = useSendMessage(clientId)
  const form = useAppForm({
    defaultValues: { subject, content: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: portalMessageSchema },
    onSubmit: async ({ value, formApi }) => {
      try {
        await send.mutateAsync(portalMessageSchema.parse(value))
      } catch {
        return // Shown through `send.error`.
      }
      // Empty, also after an answer that started with a subject.
      formApi.reset({ subject: "", content: "" }, { keepDefaultValues: true })
    },
  })

  return (
    <Panel title="Nachricht schreiben">
      <form
        noValidate
        className="flex flex-col gap-5 p-5"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        {send.error ? <FormMessage>{getClientErrorMessage(send.error)}</FormMessage> : null}
        {send.isSuccess ? (
          <FormMessage tone="success">Ihre Nachricht ist bei der Kanzlei.</FormMessage>
        ) : null}
        <form.AppField name="subject">
          {(field) => <field.TextField label="Betreff" />}
        </form.AppField>
        <form.AppField name="content">
          {(field) => <field.TextareaField label="Nachricht" rows={5} />}
        </form.AppField>
        <form.AppForm>
          <form.SubmitButton className="w-auto self-start px-5">Nachricht senden</form.SubmitButton>
        </form.AppForm>
      </form>
    </Panel>
  )
}
