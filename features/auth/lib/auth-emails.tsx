import { createHash } from "node:crypto"
import ExistingAccountEmail from "@/features/auth/emails/existing-account"
import ResetPasswordEmail from "@/features/auth/emails/reset-password"
import VerifyEmail from "@/features/auth/emails/verify-email"
import { sendEmail } from "@/lib/email/send-email"

type Recipient = { id: string; name: string; email: string }

/** Lifetime of verification and reset links; the email texts say one hour. */
export const LINK_LIFETIME_SECONDS = 60 * 60

/** Keeps the token itself out of the idempotency key sent to Resend. */
const fingerprint = (value: string) =>
  createHash("sha256").update(value).digest("hex").slice(0, 16)

export async function sendVerificationEmail(user: Recipient, url: string, token: string) {
  await sendEmail({
    to: user.email,
    subject: "Bestätigen Sie Ihre E-Mail-Adresse",
    template: <VerifyEmail name={user.name} url={url} />,
    idempotencyKey: `verify-email/${user.id}/${fingerprint(token)}`,
    category: "verify-email",
  })
}

export async function sendResetPasswordEmail(user: Recipient, url: string, token: string) {
  await sendEmail({
    to: user.email,
    subject: "Neues Passwort für advoc8.me",
    template: <ResetPasswordEmail name={user.name} url={url} />,
    idempotencyKey: `reset-password/${user.id}/${fingerprint(token)}`,
    category: "reset-password",
  })
}

export async function sendExistingAccountEmail(user: Recipient, baseURL: string) {
  // One per day is enough, so nobody can flood the address via the signup form.
  const day = new Date().toISOString().slice(0, 10)
  await sendEmail({
    to: user.email,
    subject: "Sie haben bereits ein Konto bei advoc8.me",
    template: <ExistingAccountEmail name={user.name} url={`${baseURL}/login`} />,
    idempotencyKey: `existing-account/${user.id}/${day}`,
    category: "existing-account",
  })
}
