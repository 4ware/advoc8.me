import { Resend } from "resend"
import { getEmailEnv } from "@/lib/email/env"

/** A fully rendered email, ready to hand over to a transport. */
export type EmailMessage = {
  to: string[]
  subject: string
  html: string
  text: string
  replyTo?: string
  idempotencyKey: string
  category: string
}

export type EmailResult =
  | { status: "sent"; id: string }
  | { status: "skipped"; reason: "reserved-domain" }

export type EmailTransport = (message: EmailMessage) => Promise<EmailResult>

/** Thrown when Resend rejects an email; `code` is Resend's error name. */
export class EmailError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(`Resend could not send the email (${code}): ${message}`)
    this.name = "EmailError"
    this.code = code
  }
}

// RFC 2606 / 6761: these can never receive mail, sending would only bounce.
const reservedDomain =
  /(^|\.)(test|example|invalid|localhost|example\.(com|net|org))$/i

export function isReservedAddress(address: string) {
  return reservedDomain.test(address.slice(address.lastIndexOf("@") + 1))
}

/**
 * Sends through Resend. Reserved recipients are dropped, which also keeps E2E
 * runs (users at `@advoc8.test`) from sending real email.
 */
export function createResendTransport(
  resend: Pick<Resend, "emails">,
  from: string
): EmailTransport {
  return async ({ idempotencyKey, category, ...message }) => {
    const to = message.to.filter((address) => !isReservedAddress(address))
    if (to.length === 0) return { status: "skipped", reason: "reserved-domain" }

    // The SDK reports API errors in `error` instead of throwing.
    const { data, error } = await resend.emails.send(
      { ...message, to, from, tags: [{ name: "category", value: category }] },
      { idempotencyKey }
    )
    if (error) throw new EmailError(error.name, error.message)
    return { status: "sent", id: data.id }
  }
}

let transport: EmailTransport | undefined

export function getEmailTransport(): EmailTransport {
  if (!transport) {
    const env = getEmailEnv()
    transport = createResendTransport(new Resend(env.RESEND_API_KEY), env.EMAIL_FROM)
  }
  return transport
}

/** Replaces the transport in tests, see `tests/setup.ts`. */
export function setEmailTransportForTesting(next: EmailTransport | undefined) {
  transport = next
}
