import { EmailButton } from "@/lib/email/components/email-button"
import { EmailLayout } from "@/lib/email/components/email-layout"
import { EmailText } from "@/lib/email/components/email-text"

type VerifyEmailProps = { name: string; url: string }

export default function VerifyEmail({ name, url }: VerifyEmailProps) {
  return (
    <EmailLayout
      preview="Nur noch ein Klick bis zu Ihrer Kanzlei."
      heading="Bestätigen Sie Ihre E-Mail-Adresse."
    >
      <EmailText>Guten Tag {name},</EmailText>
      <EmailText>
        willkommen bei advoc8.me. Bitte bestätigen Sie Ihre E-Mail-Adresse, um Ihr
        Konto zu aktivieren. Der Link ist eine Stunde gültig.
      </EmailText>
      <EmailButton href={url}>E-Mail-Adresse bestätigen</EmailButton>
    </EmailLayout>
  )
}

VerifyEmail.PreviewProps = {
  name: "Julia Meyer",
  url: "https://advoc8.me/api/auth/verify-email?token=beispiel",
} satisfies VerifyEmailProps
