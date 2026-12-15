"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { useJoin } from "@/features/auth/hooks/use-auth-mutations"
import { getErrorMessage } from "@/features/auth/lib/auth-error"
import { joinSchema } from "@/features/auth/types/auth"
import { useAppForm } from "@/hooks/use-app-form"

/** Creates the account of an invited person and logs them in. */
export function JoinForm({
  email,
  invitationId,
  invitationToken,
}: {
  email: string
  invitationId: string
  invitationToken: string
}) {
  const router = useRouter()
  const join = useJoin()
  const form = useAppForm({
    defaultValues: { name: "", password: "", passwordRepeat: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: joinSchema },
    onSubmit: async ({ value }) => {
      try {
        await join.mutateAsync({
          ...joinSchema.parse(value),
          email,
          invitationId,
          invitationToken,
        })
      } catch {
        return // Shown through `join.error`.
      }
      router.replace("/dashboard")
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
      {join.error ? <FormMessage>{getErrorMessage(join.error)}</FormMessage> : null}
      {/* Lets password managers save the right account. */}
      <input type="hidden" name="email" autoComplete="username" value={email} />
      <form.AppField name="name">
        {(field) => <field.TextField label="Ihr Name" autoComplete="name" />}
      </form.AppField>
      <form.AppField name="password">
        {(field) => <field.PasswordField label="Passwort" autoComplete="new-password" />}
      </form.AppField>
      <form.AppField name="passwordRepeat">
        {(field) => (
          <field.PasswordField label="Passwort wiederholen" autoComplete="new-password" />
        )}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>Konto anlegen und beitreten</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
