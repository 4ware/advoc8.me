"use client"

import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useRemoveMember } from "@/features/team/hooks/use-team"
import { getTeamErrorMessage } from "@/features/team/lib/team-error"
import type { TeamMember } from "@/features/team/types/team"

export function RemoveMemberDialog({
  member,
  open,
  onOpenChange,
}: {
  member: TeamMember
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const removeMember = useRemoveMember()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{member.name} entfernen?</DialogTitle>
          <DialogDescription>
            Die Person wird sofort abgemeldet und verliert den Zugang zu Ihrer Kanzlei. Sie
            können sie später erneut einladen.
          </DialogDescription>
        </DialogHeader>
        {removeMember.error ? (
          <FormMessage>{getTeamErrorMessage(removeMember.error)}</FormMessage>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Abbrechen
          </Button>
          <Button
            variant="destructive"
            disabled={removeMember.isPending}
            onClick={() =>
              removeMember.mutate(member.id, { onSuccess: () => onOpenChange(false) })
            }
          >
            Entfernen
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
