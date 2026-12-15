"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { getErrorMessage } from "@/features/auth/lib/auth-error"
import { emailOnlySchema } from "@/features/auth/types/auth"
import { ProfileSection } from "@/features/profile/components/profile-section"
import { useChangeEmail } from "@/features/profile/hooks/use-profile-mutations"
import { useAppForm } from "@/hooks/use-app-form"

export function EmailForm({ email }: { email: string }) {
  const changeEmail = useChangeEmail()
  const form = useAppForm({
    defaultValues: { email: "" },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: emailOnlySchema.refine(
        (values) => values.email.toLowerCase() !== email.toLowerCase(),
        { path: ["email"], error: "Das ist bereits Ihre E-Mail-Adresse." }
      ),
    },
    onSubmit: async ({ value, formApi }) => {
      try {
        await changeEmail.mutateAsync(emailOnlySchema.parse(value))
      } catch {
        return // Shown through `changeEmail.error`.
      }
      formApi.reset()
    },
  })

  return (
    <ProfileSection
      title="E-Mail-Adresse"
      description={`Sie melden sich mit ${email} an. Eine Änderung bestätigen Sie über je einen Link an die bisherige und die neue Adresse.`}
    >
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        {changeEmail.error ? (
          <FormMessage>{getErrorMessage(changeEmail.error)}</FormMessage>
        ) : null}
        {changeEmail.isSuccess ? (
          // Better Auth doesn't say whether the new address is already taken.
          <FormMessage tone="success">
            Falls die neue Adresse verwendet werden kann, haben wir einen Link an {email}{" "}
            geschickt. Bis zur Bestätigung bleibt alles wie bisher.
          </FormMessage>
        ) : null}
        <form.AppField name="email">
          {(field) => (
            <field.TextField label="Neue E-Mail-Adresse" type="email" autoComplete="email" />
          )}
        </form.AppField>
        <form.AppForm>
          <form.SubmitButton className="w-fit px-5">E-Mail-Adresse ändern</form.SubmitButton>
        </form.AppForm>
      </form>
    </ProfileSection>
  )
}
