import { EmailButton } from "@/lib/email/components/email-button"
import { EmailLayout } from "@/lib/email/components/email-layout"
import { EmailText } from "@/lib/email/components/email-text"

type PortalMessageEmailProps = {
  sender: string
  kind?: "message" | "document"
  url: string
}

/** Says only that there is something new: its content is confidential. */
export default function PortalMessageEmail({
  sender,
  kind = "message",
  url,
}: PortalMessageEmailProps) {
  const isDocument = kind === "document"
  return (
    <EmailLayout
      preview={`Im Mandantenportal wartet ${isDocument ? "ein Dokument" : "eine Nachricht"}.`}
      heading={isDocument ? "Sie haben ein neues Dokument." : "Sie haben eine neue Nachricht."}
    >
      <EmailText>Guten Tag,</EmailText>
      <EmailText>
        <strong>{sender}</strong> hat Ihnen {isDocument ? "ein Dokument" : "eine Nachricht"}{" "}
        {isDocument ? "freigegeben" : "geschickt"}. Aus Gründen der Vertraulichkeit lesen Sie
        den Inhalt erst nach der Anmeldung.
      </EmailText>
      <EmailButton href={url}>{isDocument ? "Dokument öffnen" : "Nachricht lesen"}</EmailButton>
    </EmailLayout>
  )
}

PortalMessageEmail.PreviewProps = {
  sender: "Kanzlei Westend",
  url: "https://advoc8.me/portal",
} satisfies PortalMessageEmailProps
