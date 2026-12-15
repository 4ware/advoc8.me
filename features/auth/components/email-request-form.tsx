"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { AuthCard } from "@/features/auth/components/auth-card"
import { FormMessage } from "@/features/auth/components/form-message"
import { TextLink } from "@/features/auth/components/text-link"
import { useAuthForm } from "@/features/auth/hooks/use-auth-form"
import {
  useRequestPasswordReset,
  useResendVerification,
} from "@/features/auth/hooks/use-auth-mutations"
import { getErrorMessage } from "@/features/auth/lib/auth-error"
import { emailOnlySchema } from "@/features/auth/types/auth"

const content = {
  "reset-password": {
    title: "Passwort vergessen?",
    description:
      "Geben Sie Ihre E-Mail-Adresse ein. Wir schicken Ihnen einen Link, mit dem Sie ein neues Passwort vergeben.",
    submit: "Link anfordern",
  },
  "verify-email": {
    title: "Neuen Bestätigungslink anfordern.",
    description: "Geben Sie die E-Mail-Adresse ein, mit der Sie sich registriert haben.",
    submit: "Link anfordern",
  },
}

/** Asks for an email address and sends a password reset or verification link. */
export function EmailRequestForm({
  purpose,
  linkFailed = false,
}: {
  purpose: keyof typeof content
  /** The visitor comes from an expired or invalid link. */
  linkFailed?: boolean
}) {
  const { title, description, submit } = content[purpose]
  const resetPassword = useRequestPasswordReset()
  const resendVerification = useResendVerification()
  const request = purpose === "reset-password" ? resetPassword : resendVerification

  const form = useAuthForm({
    defaultValues: { email: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: emailOnlySchema },
    onSubmit: async ({ value }) => {
      try {
        await request.mutateAsync(emailOnlySchema.parse(value))
      } catch {
        // Shown through `request.error`.
      }
    },
  })

  if (request.isSuccess) {
    return (
      <AuthCard
        title="Bitte prüfen Sie Ihr Postfach."
        description={
          <>
            Falls es zu <strong className="text-heading">{request.variables.email}</strong>{" "}
            ein passendes Konto gibt, finden Sie dort gleich eine E-Mail mit dem Link. Er
            ist eine Stunde gültig.
          </>
        }
        footer={<TextLink href="/login">Zur Anmeldung</TextLink>}
      />
    )
  }

  return (
    <AuthCard
      title={title}
      description={description}
      footer={<TextLink href="/login">Zurück zur Anmeldung</TextLink>}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        {request.error ? (
          <FormMessage>{getErrorMessage(request.error)}</FormMessage>
        ) : linkFailed ? (
          <FormMessage>Dieser Link ist ungültig oder abgelaufen.</FormMessage>
        ) : null}
        <form.AppField name="email">
          {(field) => <field.TextField label="E-Mail-Adresse" type="email" autoComplete="email" />}
        </form.AppField>
        <form.AppForm>
          <form.SubmitButton>{submit}</form.SubmitButton>
        </form.AppForm>
      </form>
    </AuthCard>
  )
}
