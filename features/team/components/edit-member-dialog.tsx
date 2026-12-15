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
import { useUpdateMember } from "@/features/team/hooks/use-team"
import { positionOptions } from "@/features/team/lib/position-options"
import { getTeamErrorMessage } from "@/features/team/lib/team-error"
import {
  updateMemberSchema,
  type TeamMember,
  type UpdateMemberValues,
} from "@/features/team/types/team"
import { useAppForm } from "@/hooks/use-app-form"

function EditMemberForm({ member, onDone }: { member: TeamMember; onDone: () => void }) {
  const updateMember = useUpdateMember()
  const defaultValues: UpdateMemberValues = {
    position: member.position,
    isAdmin: member.isAdmin,
  }
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: updateMemberSchema },
    onSubmit: async ({ value }) => {
      try {
        await updateMember.mutateAsync({ id: member.id, ...value })
      } catch {
        return // Shown through `updateMember.error`.
      }
      onDone()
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
      {updateMember.error ? (
        <FormMessage>{getTeamErrorMessage(updateMember.error)}</FormMessage>
      ) : null}
      <form.AppField name="position">
        {(field) => <field.SelectField label="Position" options={positionOptions} />}
      </form.AppField>
      {/* Owners always manage the team, and nobody gives up their own rights. */}
      {member.isOwner || member.isSelf ? null : (
        <form.AppField name="isAdmin">
          {(field) => (
            <field.CheckboxField label="Admin" description="Darf das Team verwalten." />
          )}
        </form.AppField>
      )}
      <form.AppForm>
        <form.SubmitButton>Speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

export function EditMemberDialog({
  member,
  open,
  onOpenChange,
}: {
  member: TeamMember
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{member.name} bearbeiten</DialogTitle>
          <DialogDescription>
            Name und E-Mail-Adresse ändert jedes Mitglied im eigenen Profil.
          </DialogDescription>
        </DialogHeader>
        <EditMemberForm member={member} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}
