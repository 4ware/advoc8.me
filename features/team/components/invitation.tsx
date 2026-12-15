import { FormMessage } from "@/components/form/form-message"
import { TextLink } from "@/components/text-link"
import { AuthCard } from "@/features/auth/components/auth-card"
import { AcceptInvitation } from "@/features/team/components/accept-invitation"
import { JoinForm } from "@/features/team/components/join-form"
import type { InvitationDetails } from "@/features/team/lib/get-invitation"
import { positionLabels } from "@/features/team/types/team"

/** What an invited person sees after opening the link in their email. */
export function Invitation({
  invitation,
  token,
  currentEmail,
}: {
  invitation: InvitationDetails | null
  token: string
  /** Address of the logged-in user, if any. */
  currentEmail?: string
}) {
  if (!invitation) {
    return (
      <AuthCard
        title="Einladung nicht gefunden."
        description="Diese Einladung ist ungültig, abgelaufen oder wurde bereits angenommen. Bitten Sie Ihre Kanzlei, Sie erneut einzuladen."
        footer={<TextLink href="/login">Zur Anmeldung</TextLink>}
      />
    )
  }

  const { id, email, position, organizationName, inviterName, account } = invitation
  const isRecipient = currentEmail?.toLowerCase() === email.toLowerCase()

  return (
    <AuthCard
      title="Sie sind eingeladen."
      description={
        <>
          {inviterName} lädt Sie ein, im Team von{" "}
          <strong className="text-heading">{organizationName}</strong> als{" "}
          {positionLabels[position]} mitzuarbeiten. Ihre Anmeldung:{" "}
          <strong className="text-heading">{email}</strong>
        </>
      }
    >
      {currentEmail && !isRecipient ? (
        <FormMessage>
          Sie sind als {currentEmail} angemeldet. Bitte melden Sie sich ab und öffnen Sie den
          Link erneut.
        </FormMessage>
      ) : account === "in-organization" ? (
        <FormMessage>
          Diese E-Mail-Adresse gehört bereits zu einer Kanzlei. Bitten Sie um eine Einladung an
          eine andere Adresse.
        </FormMessage>
      ) : account === "none" ? (
        <JoinForm email={email} invitationId={id} invitationToken={token} />
      ) : isRecipient ? (
        <AcceptInvitation invitationId={id} />
      ) : (
        <FormMessage tone="success">
          Sie haben bereits ein Konto. Bitte{" "}
          <TextLink href="/login">melden Sie sich an</TextLink> und öffnen Sie den Link erneut.
        </FormMessage>
      )}
    </AuthCard>
  )
}
