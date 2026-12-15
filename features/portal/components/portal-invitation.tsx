import { FormMessage } from "@/components/form/form-message"
import { TextLink } from "@/components/text-link"
import { AuthCard } from "@/features/auth/components/auth-card"
import { AcceptPortalInvitation } from "@/features/portal/components/accept-portal-invitation"
import { PortalJoinForm } from "@/features/portal/components/portal-join-form"

/** What an invited client sees after opening the link in their email. */
export function PortalInvitation({
  invitation,
  token,
  currentEmail,
}: {
  invitation: {
    id: string
    email: string
    organizationName: string
    hasAccount: boolean
  } | null
  token: string
  /** Address of the logged-in user, if any. */
  currentEmail?: string
}) {
  if (!invitation) {
    return (
      <AuthCard
        title="Einladung nicht gefunden."
        description="Diese Einladung ist ungültig, abgelaufen oder wurde bereits angenommen. Bitten Sie Ihre Kanzlei um eine neue."
        footer={<TextLink href="/login">Zur Anmeldung</TextLink>}
      />
    )
  }

  const { id, email, organizationName, hasAccount } = invitation
  const isRecipient = currentEmail?.toLowerCase() === email

  return (
    <AuthCard
      title="Ihr Mandantenportal."
      description={
        <>
          <strong className="text-heading">{organizationName}</strong> lädt Sie zum
          vertraulichen Austausch ein. Ihre Anmeldung:{" "}
          <strong className="text-heading">{email}</strong>
        </>
      }
    >
      {currentEmail && !isRecipient ? (
        <FormMessage>
          Sie sind als {currentEmail} angemeldet. Bitte melden Sie sich ab und öffnen Sie den
          Link erneut.
        </FormMessage>
      ) : !hasAccount ? (
        <PortalJoinForm email={email} accessId={id} token={token} />
      ) : isRecipient ? (
        <AcceptPortalInvitation accessId={id} token={token} />
      ) : (
        <FormMessage tone="success">
          Sie haben bereits ein Konto. Bitte{" "}
          <TextLink href="/login">melden Sie sich an</TextLink> und öffnen Sie den Link erneut.
        </FormMessage>
      )}
    </AuthCard>
  )
}
