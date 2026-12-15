"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { AuthCard } from "@/features/auth/components/auth-card"
import { CheckInbox } from "@/features/auth/components/check-inbox"
import { FormMessage } from "@/features/auth/components/form-message"
import { TextLink } from "@/features/auth/components/text-link"
import { useAuthForm } from "@/features/auth/hooks/use-auth-form"
import { useSignup } from "@/features/auth/hooks/use-auth-mutations"
import { getErrorMessage } from "@/features/auth/lib/auth-error"
import { signupSchema } from "@/features/auth/types/auth"

export function SignupForm() {
  const signup = useSignup()
  const form = useAuthForm({
    defaultValues: {
      organizationName: "",
      name: "",
      email: "",
      password: "",
      passwordRepeat: "",
    },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: signupSchema },
    onSubmit: async ({ value }) => {
      try {
        await signup.mutateAsync(signupSchema.parse(value))
      } catch {
        // Shown through `signup.error`.
      }
    },
  })

  if (signup.isSuccess) return <CheckInbox email={signup.variables.email} />

  return (
    <AuthCard
      title="Ihre Kanzlei auf advoc8.me."
      description="Registrieren Sie Ihre Kanzlei. Ihr Konto wird automatisch Inhaber der Kanzlei."
      footer={
        <>
          Bereits registriert? <TextLink href="/login">Anmelden</TextLink>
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
        {signup.error ? <FormMessage>{getErrorMessage(signup.error)}</FormMessage> : null}
        <form.AppField name="organizationName">
          {(field) => <field.TextField label="Kanzleiname" autoComplete="organization" />}
        </form.AppField>
        <form.AppField name="name">
          {(field) => <field.TextField label="Ihr Name" autoComplete="name" />}
        </form.AppField>
        <form.AppField name="email">
          {(field) => <field.TextField label="E-Mail-Adresse" type="email" autoComplete="email" />}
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
          <form.SubmitButton>Kanzlei registrieren</form.SubmitButton>
        </form.AppForm>
      </form>
    </AuthCard>
  )
}
