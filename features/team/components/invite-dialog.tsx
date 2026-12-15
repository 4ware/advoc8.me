"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useInviteMember } from "@/features/team/hooks/use-team"
import { positionOptions } from "@/features/team/lib/position-options"
import { getTeamErrorMessage } from "@/features/team/lib/team-error"
import { inviteMemberSchema, type InviteMemberValues } from "@/features/team/types/team"
import { useAppForm } from "@/hooks/use-app-form"

const defaultValues: InviteMemberValues = { email: "", position: "lawyer", isAdmin: false }

function InviteForm({ onInvited }: { onInvited: (email: string) => void }) {
  const invite = useInviteMember()
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: inviteMemberSchema },
    onSubmit: async ({ value }) => {
      const values = inviteMemberSchema.parse(value)
      try {
        await invite.mutateAsync(values)
      } catch {
        return // Shown through `invite.error`.
      }
      onInvited(values.email)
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
      {invite.error ? <FormMessage>{getTeamErrorMessage(invite.error)}</FormMessage> : null}
      <form.AppField name="email">
        {(field) => <field.TextField label="E-Mail-Adresse" type="email" autoComplete="off" />}
      </form.AppField>
      <form.AppField name="position">
        {(field) => <field.SelectField label="Position" options={positionOptions} />}
      </form.AppField>
      <form.AppField name="isAdmin">
        {(field) => (
          <field.CheckboxField label="Admin" description="Darf das Team verwalten." />
        )}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>Einladung senden</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

export function InviteDialog({
  open,
  onOpenChange,
  onInvited,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onInvited: (email: string) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mitglied einladen</DialogTitle>
          <DialogDescription>
            Die Person erhält eine E-Mail mit einem Link, der sieben Tage gültig ist.
          </DialogDescription>
        </DialogHeader>
        <InviteForm onInvited={onInvited} />
      </DialogContent>
    </Dialog>
  )
}
