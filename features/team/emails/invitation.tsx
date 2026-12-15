import { EmailButton } from "@/lib/email/components/email-button"
import { EmailLayout } from "@/lib/email/components/email-layout"
import { EmailText } from "@/lib/email/components/email-text"

type InvitationEmailProps = {
  inviterName: string
  organizationName: string
  position: string
  url: string
}

export default function InvitationEmail({
  inviterName,
  organizationName,
  position,
  url,
}: InvitationEmailProps) {
  return (
    <EmailLayout
      preview={`${inviterName} lädt Sie zu advoc8.me ein.`}
      heading="Sie sind eingeladen."
    >
      <EmailText>Guten Tag,</EmailText>
      <EmailText>
        {inviterName} lädt Sie ein, bei advoc8.me im Team von{" "}
        <strong>{organizationName}</strong> als {position} mitzuarbeiten. Die Einladung
        ist sieben Tage gültig. Wenn Sie nichts damit anfangen können, ignorieren Sie
        diese E-Mail einfach.
      </EmailText>
      <EmailButton href={url}>Einladung annehmen</EmailButton>
    </EmailLayout>
  )
}

InvitationEmail.PreviewProps = {
  inviterName: "Julia Meyer",
  organizationName: "Kanzlei Westend",
  position: "Anwalt",
  url: "https://advoc8.me/invitation?id=beispiel&token=beispiel",
} satisfies InvitationEmailProps
