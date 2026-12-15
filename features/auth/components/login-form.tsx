"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { useRouter } from "next/navigation"
import { AuthCard } from "@/features/auth/components/auth-card"
import { FormMessage } from "@/features/auth/components/form-message"
import { TextLink } from "@/features/auth/components/text-link"
import { useAuthForm } from "@/features/auth/hooks/use-auth-form"
import { useLogin } from "@/features/auth/hooks/use-auth-mutations"
import { getErrorMessage } from "@/features/auth/lib/auth-error"
import { loginSchema } from "@/features/auth/types/auth"

export function LoginForm({ passwordReset = false }: { passwordReset?: boolean }) {
  const router = useRouter()
  const login = useLogin()
  const form = useAuthForm({
    defaultValues: { email: "", password: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: loginSchema },
    onSubmit: async ({ value }) => {
      try {
        await login.mutateAsync(loginSchema.parse(value))
      } catch {
        return // Shown through `login.error`.
      }
      router.replace("/dashboard")
    },
  })

  return (
    <AuthCard
      title="Willkommen zurück."
      description="Melden Sie sich in Ihrer Kanzlei an."
      footer={
        <>
          Noch kein Konto? <TextLink href="/signup">Kanzlei registrieren</TextLink>
        </>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        {passwordReset && !login.error ? (
          <FormMessage tone="success">
            Ihr Passwort wurde geändert. Sie können sich jetzt anmelden.
          </FormMessage>
        ) : null}
        {login.error ? <FormMessage>{getErrorMessage(login.error)}</FormMessage> : null}
        <form.AppField name="email">
          {(field) => <field.TextField label="E-Mail-Adresse" type="email" autoComplete="email" />}
        </form.AppField>
        <form.AppField name="password">
          {(field) => (
            <field.PasswordField
              label="Passwort"
              autoComplete="current-password"
              action={
                <span className="text-sm">
                  <TextLink href="/forgot-password">Passwort vergessen?</TextLink>
                </span>
              }
            />
          )}
        </form.AppField>
        <form.AppForm>
          <form.SubmitButton>Anmelden</form.SubmitButton>
        </form.AppForm>
      </form>
    </AuthCard>
  )
}
