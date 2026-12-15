import { beforeEach, expect, test } from "bun:test"
import { clearSentEmails, sentEmails } from "@/tests/email"
import {
  sendExistingAccountEmail,
  sendResetPasswordEmail,
  sendVerificationEmail,
} from "./auth-emails"

beforeEach(clearSentEmails)

const user = { id: "u1", name: "Julia Meyer", email: "julia@advoc8.test" }
const url = "https://advoc8.me/link?token=geheim"

test.each([
  [sendVerificationEmail, "verify-email", "Bestätigen Sie Ihre E-Mail-Adresse"],
  [sendResetPasswordEmail, "reset-password", "Neues Passwort für advoc8.me"],
])("%p addresses the user and contains the link", async (send, category, subject) => {
  await send(user, url, "geheim")
  const [email] = sentEmails
  expect(email).toMatchObject({ to: [user.email], category, subject })
  expect(email.text).toContain("Guten Tag Julia Meyer")
  expect(email.text).toContain(url)
  expect(email.idempotencyKey).not.toContain("geheim")
})

test("the existing-account notice has one key per day", async () => {
  await sendExistingAccountEmail(user, "https://advoc8.me")
  await sendExistingAccountEmail(user, "https://advoc8.me")
  expect(sentEmails[0].text).toContain("https://advoc8.me/login")
  expect(sentEmails[0].idempotencyKey).toBe(sentEmails[1].idempotencyKey)
})
