import type { ReactElement } from "react"
import { render } from "react-email"
import { z } from "zod"
import { getEmailTransport, type EmailResult } from "@/lib/email/transport"

const sendEmailSchema = z.object({
  to: z
    .union([z.email(), z.array(z.email()).min(1).max(50)])
    .transform((to) => (Array.isArray(to) ? to : [to])),
  subject: z
    .string()
    .trim()
    .min(1)
    .regex(/^[^\r\n]*$/, { error: "Subject must be a single line" }),
  replyTo: z.email().optional(),
  idempotencyKey: z.string().min(1).max(256),
  category: z
    .string()
    .max(256)
    .regex(/^[a-zA-Z0-9_-]+$/, { error: "Use letters, digits, _ and - only" }),
})

export type SendEmailOptions = z.input<typeof sendEmailSchema> & {
  /** React Email template from `features/<feature-name>/emails/`. */
  template: ReactElement
}

/**
 * Sends a transactional email through Resend. The only way to send email in
 * this project, and server-side only. Throws when the email can't be sent.
 *
 * @param options.idempotencyKey `<event-type>/<entity-id>`, e.g.
 *   `welcome/user-123`. Resend sends the same key only once within 24 hours,
 *   so retrying with it is safe.
 * @param options.category Groups emails in Resend, e.g. `welcome`.
 */
export async function sendEmail({
  template,
  ...options
}: SendEmailOptions): Promise<EmailResult> {
  const message = sendEmailSchema.parse(options)
  const [html, text] = await Promise.all([
    render(template),
    render(template, { plainText: true }),
  ])
  return getEmailTransport()({ ...message, html, text })
}
