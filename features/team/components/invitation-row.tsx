"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useResendInvitation, useWithdrawInvitation } from "@/features/team/hooks/use-team"
import { getTeamErrorMessage } from "@/features/team/lib/team-error"
import { positionLabels, type TeamInvitation } from "@/features/team/types/team"

const dateFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeZone: "Europe/Berlin",
})

export function InvitationRow({ invitation }: { invitation: TeamInvitation }) {
  const resend = useResendInvitation()
  const withdraw = useWithdrawInvitation()
  const error = resend.error ?? withdraw.error
  const isPending = resend.isPending || withdraw.isPending

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-5 py-3.5 first:border-t-0">
      <div className="min-w-0 flex-1 basis-48">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="truncate">{invitation.email}</span>
          {invitation.isAdmin ? <Badge variant="secondary">Admin</Badge> : null}
        </p>
        <p className="text-sm text-muted-foreground">
          {positionLabels[invitation.position]} ·{" "}
          {invitation.expired ? "abgelaufen am" : "gültig bis"}{" "}
          {dateFormat.format(invitation.expiresAt)}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Einladung an ${invitation.email} erneut senden`}
        disabled={isPending}
        onClick={() => resend.mutate(invitation.id)}
      >
        {resend.isSuccess ? "Gesendet" : "Erneut senden"}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Einladung an ${invitation.email} zurückziehen`}
        disabled={isPending}
        onClick={() => withdraw.mutate(invitation.id)}
      >
        Zurückziehen
      </Button>
      {error ? (
        <p role="alert" className="w-full text-sm text-destructive">
          {getTeamErrorMessage(error)}
        </p>
      ) : null}
    </li>
  )
}
