import { createHash } from "node:crypto"
import { z } from "zod"
import ChangeEmail from "@/features/auth/emails/change-email"
import ConfirmNewEmail from "@/features/auth/emails/confirm-new-email"
import ExistingAccountEmail from "@/features/auth/emails/existing-account"
import ResetPasswordEmail from "@/features/auth/emails/reset-password"
import VerifyEmail from "@/features/auth/emails/verify-email"
import type { EmailChangeStep } from "@/features/auth/types/auth"
import { sendEmail } from "@/lib/email/send-email"

type Recipient = { id: string; name: string; email: string; emailVerified?: boolean }

/** Lifetime of verification and reset links; the email texts say one hour. */
export const LINK_LIFETIME_SECONDS = 60 * 60

/** Keeps the token itself out of the idempotency key sent to Resend. */
const fingerprint = (value: string) =>
  createHash("sha256").update(value).digest("hex").slice(0, 16)

/** Sends the link back to `/profile`, which explains the step just done. */
function withEmailChangeStep(url: string, step: EmailChangeStep) {
  const link = new URL(url)
  link.searchParams.set("callbackURL", `/profile?email=${step}`)
  return link.toString()
}

const tokenSchema = z.object({ requestType: z.string().optional() })

/** Better Auth verifies signups and changed addresses through the same email. */
function isEmailChange(token: string) {
  const payload = Buffer.from(token.split(".")[1] ?? "", "base64url").toString()
  try {
    const { requestType } = tokenSchema.parse(JSON.parse(payload))
    return requestType === "change-email-verification"
  } catch {
    return false
  }
}

/** First step of an email change, sent to the current address. */
export async function sendChangeEmailConfirmation(
  user: Recipient,
  newEmail: string,
  url: string,
  token: string
) {
  await sendEmail({
    to: user.email,
    subject: "Änderung Ihrer E-Mail-Adresse bestätigen",
    template: (
      <ChangeEmail
        name={user.name}
        newEmail={newEmail}
        url={withEmailChangeStep(url, "confirmed")}
      />
    ),
    idempotencyKey: `change-email/${user.id}/${fingerprint(token)}`,
    category: "change-email",
  })
}

/** For signups, and as the second step of an email change to the new address. */
export async function sendVerificationEmail(user: Recipient, url: string, token: string) {
  if (isEmailChange(token)) {
    await sendEmail({
      to: user.email,
      subject: "Bestätigen Sie Ihre neue E-Mail-Adresse",
      template: (
        <ConfirmNewEmail name={user.name} url={withEmailChangeStep(url, "changed")} />
      ),
      idempotencyKey: `confirm-new-email/${user.id}/${fingerprint(token)}`,
      category: "confirm-new-email",
    })
    return
  }
  // Invited users already proved their address by opening the invitation.
  if (user.emailVerified) return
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
