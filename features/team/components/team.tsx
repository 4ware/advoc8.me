"use client"

import * as React from "react"
import { UserPlusIcon } from "lucide-react"
import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import { InvitationRow } from "@/features/team/components/invitation-row"
import { InviteDialog } from "@/features/team/components/invite-dialog"
import { MemberRow } from "@/features/team/components/member-row"
import { useTeam } from "@/features/team/hooks/use-team"
import { getTeamErrorMessage } from "@/features/team/lib/team-error"

function TeamPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-[8px] border bg-card">
      <h2 className="border-b px-5 py-4 text-sm font-semibold">{title}</h2>
      {children}
    </section>
  )
}

/** Members and pending invitations of the Kanzlei, for owners and admins. */
export function Team() {
  const team = useTeam()
  const [inviting, setInviting] = React.useState(false)
  const [invitedEmail, setInvitedEmail] = React.useState<string>()

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-[28px] font-semibold tracking-[-0.8px]">
            Team<span className="text-secondary-foreground">.</span>
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Wer in Ihrer Kanzlei mitarbeitet.
          </p>
        </div>
        <Button className="h-10 px-4" onClick={() => setInviting(true)}>
          <UserPlusIcon />
          Mitglied einladen
        </Button>
      </div>
      <div className="mt-7 flex flex-col gap-5">
        {invitedEmail ? (
          <FormMessage tone="success">
            Wir haben eine Einladung an {invitedEmail} geschickt.
          </FormMessage>
        ) : null}
        {team.error ? <FormMessage>{getTeamErrorMessage(team.error)}</FormMessage> : null}
        {team.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Team wird geladen …
          </p>
        ) : null}
        {team.data ? (
          <>
            <TeamPanel title="Mitglieder">
              <ul>
                {team.data.members.map((member) => (
                  <MemberRow key={member.id} member={member} />
                ))}
              </ul>
            </TeamPanel>
            <TeamPanel title="Offene Einladungen">
              {team.data.invitations.length ? (
                <ul>
                  {team.data.invitations.map((invitation) => (
                    <InvitationRow key={invitation.id} invitation={invitation} />
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-6 text-sm text-muted-foreground">
                  Keine offenen Einladungen.
                </p>
              )}
            </TeamPanel>
          </>
        ) : null}
      </div>
      <InviteDialog
        open={inviting}
        onOpenChange={setInviting}
        onInvited={(email) => {
          setInvitedEmail(email)
          setInviting(false)
        }}
      />
    </>
  )
}
