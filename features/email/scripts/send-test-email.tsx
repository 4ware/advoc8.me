/**
 * Sends one real email to check the Resend setup:
 *
 *   bun run email:test [recipient]
 *
 * Defaults to Resend's test inbox, which accepts everything.
 */
import TestEmail from "@/features/email/emails/test-email"
import { sendEmail } from "@/lib/email/send-email"

const to = process.argv[2] ?? "delivered@resend.dev"

try {
  const result = await sendEmail({
    to,
    subject: "advoc8.me: Test-E-Mail",
    template: <TestEmail />,
    idempotencyKey: `setup-test/${crypto.randomUUID()}`,
    category: "setup-test",
  })
  console.log(result.status === "sent" ? `Sent to ${to} (${result.id})` : `Skipped: ${result.reason}`)
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
