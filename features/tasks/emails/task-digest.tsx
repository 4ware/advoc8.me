import { EmailButton } from "@/lib/email/components/email-button"
import { EmailLayout } from "@/lib/email/components/email-layout"
import { EmailText } from "@/lib/email/components/email-text"

type TaskDigestEmailProps = { lines: string[]; url: string }

/** Only numbers: titles and clients are confidential. */
export default function TaskDigestEmail({ lines, url }: TaskDigestEmailProps) {
  return (
    <EmailLayout preview={lines.join(", ")} heading="Ihre Fristen und Aufgaben.">
      <EmailText>Guten Tag,</EmailText>
      <EmailText>bitte kümmern Sie sich um Folgendes:</EmailText>
      {lines.map((line) => (
        <EmailText key={line}>
          <strong>{line}</strong>
        </EmailText>
      ))}
      <EmailText>Die Einzelheiten sehen Sie nach der Anmeldung.</EmailText>
      <EmailButton href={url}>Fristen und Aufgaben öffnen</EmailButton>
    </EmailLayout>
  )
}

TaskDigestEmail.PreviewProps = {
  lines: ["Überfällig: 1 Frist", "Heute fällig: 2 Fristen, 1 weiterer Eintrag"],
  url: "https://advoc8.me/tasks",
} satisfies TaskDigestEmailProps
