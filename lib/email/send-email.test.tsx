import { beforeEach, describe, expect, test } from "bun:test"
import TestEmail from "@/features/email/emails/test-email"
import { clearSentEmails, sentEmails } from "@/tests/email"
import { sendEmail, type SendEmailOptions } from "./send-email"

beforeEach(clearSentEmails)

const options: SendEmailOptions = {
  to: "kanzlei@advoc8.test",
  subject: "Willkommen",
  template: <TestEmail />,
  idempotencyKey: "welcome/user-1",
  category: "welcome",
}

describe("sendEmail", () => {
  test("renders the template as HTML and plain text", async () => {
    expect((await sendEmail(options)).status).toBe("sent")
    expect(sentEmails).toHaveLength(1)
    const [email] = sentEmails
    expect(email).toMatchObject({
      to: ["kanzlei@advoc8.test"],
      subject: "Willkommen",
      idempotencyKey: "welcome/user-1",
      category: "welcome",
    })
    expect(email.html).toContain('lang="de"')
    expect(email.html).toContain("Alles bereit.")
    expect(email.html).toContain("rgb(10,36,99)")
    expect(email.text).toContain("über Resend ist eingerichtet")
    expect(email.text).not.toContain("<")
  })

  test.each([
    ["an invalid recipient", { to: "kein-empfänger" }],
    ["no recipients", { to: [] }],
    ["a multi-line subject", { subject: "Hallo\nBcc: x@advoc8.me" }],
    ["an empty idempotency key", { idempotencyKey: "" }],
    ["a category Resend would reject", { category: "für alle" }],
  ])("rejects %s", async (_, invalid) => {
    const error = await sendEmail({ ...options, ...invalid }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(Error)
    expect(sentEmails).toHaveLength(0)
  })
})
