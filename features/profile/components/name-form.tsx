"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { getErrorMessage } from "@/features/auth/lib/auth-error"
import { userNameFormSchema } from "@/features/auth/types/auth"
import { ProfileSection } from "@/features/profile/components/profile-section"
import { useUpdateName } from "@/features/profile/hooks/use-profile-mutations"
import { useAppForm } from "@/hooks/use-app-form"

export function NameForm({ name }: { name: string }) {
  const router = useRouter()
  const updateName = useUpdateName()
  const form = useAppForm({
    defaultValues: { name },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: userNameFormSchema },
    onSubmit: async ({ value }) => {
      try {
        await updateName.mutateAsync(userNameFormSchema.parse(value))
      } catch {
        return // Shown through `updateName.error`.
      }
      // The session is read on the server, so the menu updates with it.
      router.refresh()
    },
  })

  return (
    <ProfileSection title="Name" description="So werden Sie in Ihrer Kanzlei angezeigt.">
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        {updateName.error ? (
          <FormMessage>{getErrorMessage(updateName.error)}</FormMessage>
        ) : null}
        {updateName.isSuccess ? (
          <FormMessage tone="success">Ihr Name wurde gespeichert.</FormMessage>
        ) : null}
        <form.AppField name="name">
          {(field) => <field.TextField label="Ihr Name" autoComplete="name" />}
        </form.AppField>
        <form.AppForm>
          <form.SubmitButton className="w-fit px-5">Name speichern</form.SubmitButton>
        </form.AppForm>
      </form>
    </ProfileSection>
  )
}
