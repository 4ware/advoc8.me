import { EmailButton } from "@/lib/email/components/email-button"
import { EmailLayout } from "@/lib/email/components/email-layout"
import { EmailText } from "@/lib/email/components/email-text"

type PortalInvitationEmailProps = { organizationName: string; url: string }

export default function PortalInvitationEmail({
  organizationName,
  url,
}: PortalInvitationEmailProps) {
  return (
    <EmailLayout
      preview={`${organizationName} lädt Sie ins Mandantenportal ein.`}
      heading="Ihr Zugang zum Mandantenportal."
    >
      <EmailText>Guten Tag,</EmailText>
      <EmailText>
        <strong>{organizationName}</strong> lädt Sie ins Mandantenportal ein. Dort lesen Sie
        Nachrichten Ihrer Kanzlei, antworten sicher und sehen Ihre hinterlegten Daten. Die
        Einladung ist 14 Tage gültig. Wenn Sie nichts damit anfangen können, ignorieren Sie
        diese E-Mail einfach.
      </EmailText>
      <EmailButton href={url}>Zugang einrichten</EmailButton>
    </EmailLayout>
  )
}

PortalInvitationEmail.PreviewProps = {
  organizationName: "Kanzlei Westend",
  url: "https://advoc8.me/portal/invitation?id=beispiel&token=beispiel",
} satisfies PortalInvitationEmailProps
