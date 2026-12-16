import { noticeTexts, type NoticeKind } from "@/features/portal/lib/notice-texts"
import { EmailButton } from "@/lib/email/components/email-button"
import { EmailLayout } from "@/lib/email/components/email-layout"
import { EmailText } from "@/lib/email/components/email-text"

type PortalMessageEmailProps = { sender: string; kind?: NoticeKind; url: string }

/** Says only that there is something new: its content is confidential. */
export default function PortalMessageEmail({
  sender,
  kind = "message",
  url,
}: PortalMessageEmailProps) {
  const { heading, action, button } = noticeTexts[kind]
  return (
    <EmailLayout preview={heading} heading={heading}>
      <EmailText>Guten Tag,</EmailText>
      <EmailText>
        <strong>{sender}</strong> {action}. Aus Gründen der Vertraulichkeit sehen Sie den Inhalt
        erst nach der Anmeldung.
      </EmailText>
      <EmailButton href={url}>{button}</EmailButton>
    </EmailLayout>
  )
}

PortalMessageEmail.PreviewProps = {
  sender: "Kanzlei Westend",
  url: "https://advoc8.me/portal",
} satisfies PortalMessageEmailProps
