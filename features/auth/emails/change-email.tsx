import { EmailButton } from "@/lib/email/components/email-button"
import { EmailLayout } from "@/lib/email/components/email-layout"
import { EmailText } from "@/lib/email/components/email-text"

type ChangeEmailProps = { name: string; newEmail: string; url: string }

/** First step of an email change, sent to the current address. */
export default function ChangeEmail({ name, newEmail, url }: ChangeEmailProps) {
  return (
    <EmailLayout
      preview="Bitte bestätigen Sie die Änderung."
      heading="E-Mail-Adresse ändern?"
    >
      <EmailText>Guten Tag {name},</EmailText>
      <EmailText>
        die E-Mail-Adresse Ihres Kontos soll in <strong>{newEmail}</strong> geändert
        werden. Nach Ihrer Bestätigung schicken wir einen weiteren Link an die neue
        Adresse. Waren Sie das nicht, klicken Sie den Link nicht an und ändern Sie Ihr
        Passwort. Der Link ist eine Stunde gültig.
      </EmailText>
      <EmailButton href={url}>Änderung bestätigen</EmailButton>
    </EmailLayout>
  )
}

ChangeEmail.PreviewProps = {
  name: "Julia Meyer",
  newEmail: "julia@kanzlei-westend.de",
  url: "https://advoc8.me/api/auth/verify-email?token=beispiel",
} satisfies ChangeEmailProps
