"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { AuthRequestError, getErrorMessage } from "@/features/auth/lib/auth-error"
import { joinSchema } from "@/features/auth/types/auth"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { useJoinPortal } from "@/features/portal/hooks/use-portal"
import type { PortalAcceptValues } from "@/features/portal/types/portal"
import { useAppForm } from "@/hooks/use-app-form"

/** Creates the client's account and opens the portal. */
export function PortalJoinForm({
  email,
  accessId,
  token,
}: PortalAcceptValues & { email: string }) {
  const router = useRouter()
  const join = useJoinPortal()
  const form = useAppForm({
    defaultValues: { name: "", password: "", passwordRepeat: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: joinSchema },
    onSubmit: async ({ value }) => {
      try {
        await join.mutateAsync({ ...joinSchema.parse(value), email, accessId, token })
      } catch {
        return // Shown through `join.error`.
      }
      router.replace("/portal")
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
      {join.error ? (
        <FormMessage>
          {join.error instanceof AuthRequestError
            ? getErrorMessage(join.error)
            : getClientErrorMessage(join.error)}
        </FormMessage>
      ) : null}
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
        <form.SubmitButton>Zugang einrichten</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
