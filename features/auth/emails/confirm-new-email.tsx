import { EmailButton } from "@/lib/email/components/email-button"
import { EmailLayout } from "@/lib/email/components/email-layout"
import { EmailText } from "@/lib/email/components/email-text"

type ConfirmNewEmailProps = { name: string; url: string }

/** Second step of an email change, sent to the new address. */
export default function ConfirmNewEmail({ name, url }: ConfirmNewEmailProps) {
  return (
    <EmailLayout
      preview="Nur noch ein Klick, dann ist die Adresse geändert."
      heading="Bestätigen Sie Ihre neue Adresse."
    >
      <EmailText>Guten Tag {name},</EmailText>
      <EmailText>
        mit diesem Link bestätigen Sie Ihre neue E-Mail-Adresse. Danach melden Sie
        sich mit ihr an. Der Link ist eine Stunde gültig.
      </EmailText>
      <EmailButton href={url}>Neue Adresse bestätigen</EmailButton>
    </EmailLayout>
  )
}

ConfirmNewEmail.PreviewProps = {
  name: "Julia Meyer",
  url: "https://advoc8.me/api/auth/verify-email?token=beispiel",
} satisfies ConfirmNewEmailProps
