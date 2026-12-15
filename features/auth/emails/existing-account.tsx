import { EmailButton } from "@/lib/email/components/email-button"
import { EmailLayout } from "@/lib/email/components/email-layout"
import { EmailText } from "@/lib/email/components/email-text"

type ExistingAccountEmailProps = { name: string; url: string }

/** Sent instead of a verification email when the address already has an account. */
export default function ExistingAccountEmail({ name, url }: ExistingAccountEmailProps) {
  return (
    <EmailLayout
      preview="Für diese E-Mail-Adresse gibt es schon ein Konto."
      heading="Sie haben bereits ein Konto."
    >
      <EmailText>Guten Tag {name},</EmailText>
      <EmailText>
        jemand wollte mit Ihrer E-Mail-Adresse ein neues Konto bei advoc8.me
        anlegen. Waren Sie das, melden Sie sich einfach an oder vergeben Sie dort
        ein neues Passwort. Andernfalls müssen Sie nichts tun.
      </EmailText>
      <EmailButton href={url}>Zur Anmeldung</EmailButton>
    </EmailLayout>
  )
}

ExistingAccountEmail.PreviewProps = {
  name: "Julia Meyer",
  url: "https://advoc8.me/login",
} satisfies ExistingAccountEmailProps
