import { Text } from "react-email"
import { EmailLayout } from "@/lib/email/components/email-layout"

/** Sent by `bun run email:test` to check the Resend setup. */
export default function TestEmail() {
  return (
    <EmailLayout preview="Der E-Mail-Versand funktioniert." heading="Alles bereit.">
      <Text className="text-muted m-0 text-[16px] leading-[26px]">
        Der E-Mail-Versand von advoc8.me über Resend ist eingerichtet.
      </Text>
    </EmailLayout>
  )
}
