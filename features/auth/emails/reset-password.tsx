import { EmailButton } from "@/lib/email/components/email-button"
import { EmailLayout } from "@/lib/email/components/email-layout"
import { EmailText } from "@/lib/email/components/email-text"

type ResetPasswordEmailProps = { name: string; url: string }

export default function ResetPasswordEmail({ name, url }: ResetPasswordEmailProps) {
  return (
    <EmailLayout
      preview="Vergeben Sie ein neues Passwort für advoc8.me."
      heading="Neues Passwort vergeben."
    >
      <EmailText>Guten Tag {name},</EmailText>
      <EmailText>
        für Ihr Konto wurde ein neues Passwort angefordert. Der Link ist eine
        Stunde gültig. Waren Sie das nicht, können Sie diese E-Mail ignorieren; Ihr
        Passwort bleibt unverändert.
      </EmailText>
      <EmailButton href={url}>Neues Passwort vergeben</EmailButton>
    </EmailLayout>
  )
}

ResetPasswordEmail.PreviewProps = {
  name: "Julia Meyer",
  url: "https://advoc8.me/api/auth/reset-password/beispiel",
} satisfies ResetPasswordEmailProps
