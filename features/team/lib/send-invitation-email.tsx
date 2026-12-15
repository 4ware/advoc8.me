import InvitationEmail from "@/features/team/emails/invitation"
import { createInvitationToken } from "@/features/team/lib/invitation-token"
import { positionLabels, type MemberPosition } from "@/features/team/types/team"
import { sendEmail } from "@/lib/email/send-email"

/** The email text says seven days. */
export const INVITATION_LIFETIME_SECONDS = 7 * 24 * 60 * 60

export function invitationUrl(baseURL: string, secret: string, invitationId: string) {
  const url = new URL("/invitation", baseURL)
  url.searchParams.set("id", invitationId)
  url.searchParams.set("token", createInvitationToken(secret, invitationId))
  return url.toString()
}

export async function sendInvitationEmail({
  invitation,
  inviterName,
  organizationName,
  url,
}: {
  invitation: { id: string; email: string; position: MemberPosition; expiresAt: Date }
  inviterName: string
  organizationName: string
  url: string
}) {
  await sendEmail({
    to: invitation.email,
    // Names are free text, the subject has to stay a single line.
    subject: `Einladung zu ${organizationName}`.replace(/\s+/g, " "),
    template: (
      <InvitationEmail
        inviterName={inviterName}
        organizationName={organizationName}
        position={positionLabels[invitation.position]}
        url={url}
      />
    ),
    // Sending an invitation again extends it, which makes for a new key.
    idempotencyKey: `invitation/${invitation.id}/${invitation.expiresAt.getTime()}`,
    category: "invitation",
  })
}
