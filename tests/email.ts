import type { EmailMessage, EmailTransport } from "@/lib/email/transport"

/** Emails "sent" during tests. Clear it with `clearSentEmails()`. */
export const sentEmails: EmailMessage[] = []

export const captureTransport: EmailTransport = async (message) => {
  sentEmails.push(message)
  return { status: "sent", id: `test-${sentEmails.length}` }
}

export function clearSentEmails() {
  sentEmails.length = 0
}
