"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { useRouter } from "next/navigation"
import { AuthCard } from "@/features/auth/components/auth-card"
import { FormMessage } from "@/features/auth/components/form-message"
import { TextLink } from "@/features/auth/components/text-link"
import { useAuthForm } from "@/features/auth/hooks/use-auth-form"
import { useResetPassword } from "@/features/auth/hooks/use-auth-mutations"
import { getErrorMessage } from "@/features/auth/lib/auth-error"
import { resetPasswordSchema } from "@/features/auth/types/auth"

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter()
  const resetPassword = useResetPassword()
  const form = useAuthForm({
    defaultValues: { password: "", passwordRepeat: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: resetPasswordSchema },
    onSubmit: async ({ value }) => {
      try {
        await resetPassword.mutateAsync({ token, password: value.password })
      } catch {
        return // Shown through `resetPassword.error`.
      }
      router.replace("/login?reset=1")
    },
  })

  return (
    <AuthCard
      title="Neues Passwort vergeben."
      description="Danach werden Sie auf allen Geräten abgemeldet."
      footer={<TextLink href="/forgot-password">Neuen Link anfordern</TextLink>}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        {resetPassword.error ? (
          <FormMessage>{getErrorMessage(resetPassword.error)}</FormMessage>
        ) : null}
        <form.AppField name="password">
          {(field) => <field.PasswordField label="Neues Passwort" autoComplete="new-password" />}
        </form.AppField>
        <form.AppField name="passwordRepeat">
          {(field) => (
            <field.PasswordField label="Passwort wiederholen" autoComplete="new-password" />
          )}
        </form.AppField>
        <form.AppForm>
          <form.SubmitButton>Passwort speichern</form.SubmitButton>
        </form.AppForm>
      </form>
    </AuthCard>
  )
}
