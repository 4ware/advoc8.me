"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { getErrorMessage } from "@/features/auth/lib/auth-error"
import { changePasswordSchema } from "@/features/auth/types/auth"
import { ProfileSection } from "@/features/profile/components/profile-section"
import { useChangePassword } from "@/features/profile/hooks/use-profile-mutations"
import { useAppForm } from "@/hooks/use-app-form"

export function PasswordForm() {
  const changePassword = useChangePassword()
  const form = useAppForm({
    defaultValues: { currentPassword: "", password: "", passwordRepeat: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: changePasswordSchema },
    onSubmit: async ({ value, formApi }) => {
      try {
        await changePassword.mutateAsync(value)
      } catch {
        return // Shown through `changePassword.error`.
      }
      formApi.reset()
    },
  })

  return (
    <ProfileSection
      title="Passwort"
      description="Nach der Änderung werden Sie auf allen anderen Geräten abgemeldet."
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        {changePassword.error ? (
          <FormMessage>{getErrorMessage(changePassword.error)}</FormMessage>
        ) : null}
        {changePassword.isSuccess ? (
          <FormMessage tone="success">Ihr Passwort wurde geändert.</FormMessage>
        ) : null}
        <form.AppField name="currentPassword">
          {(field) => (
            <field.PasswordField label="Aktuelles Passwort" autoComplete="current-password" />
          )}
        </form.AppField>
        <form.AppField name="password">
          {(field) => <field.PasswordField label="Neues Passwort" autoComplete="new-password" />}
        </form.AppField>
        <form.AppField name="passwordRepeat">
          {(field) => (
            <field.PasswordField label="Passwort wiederholen" autoComplete="new-password" />
          )}
        </form.AppField>
        <form.AppForm>
          <form.SubmitButton className="w-fit px-5">Passwort ändern</form.SubmitButton>
        </form.AppForm>
      </form>
    </ProfileSection>
  )
}
