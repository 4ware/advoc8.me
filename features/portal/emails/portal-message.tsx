import { EmailButton } from "@/lib/email/components/email-button"
import { EmailLayout } from "@/lib/email/components/email-layout"
import { EmailText } from "@/lib/email/components/email-text"

type PortalMessageEmailProps = { sender: string; url: string }

/** Says only that there is a message: its content is confidential. */
export default function PortalMessageEmail({ sender, url }: PortalMessageEmailProps) {
  return (
    <EmailLayout
      preview="Im Mandantenportal wartet eine Nachricht."
      heading="Sie haben eine neue Nachricht."
    >
      <EmailText>Guten Tag,</EmailText>
      <EmailText>
        <strong>{sender}</strong> hat Ihnen eine Nachricht geschickt. Aus Gründen der
        Vertraulichkeit lesen Sie den Inhalt erst nach der Anmeldung.
      </EmailText>
      <EmailButton href={url}>Nachricht lesen</EmailButton>
    </EmailLayout>
  )
}

PortalMessageEmail.PreviewProps = {
  sender: "Kanzlei Westend",
  url: "https://advoc8.me/portal",
} satisfies PortalMessageEmailProps
