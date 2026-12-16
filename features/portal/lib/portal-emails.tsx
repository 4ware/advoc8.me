import PortalInvitationEmail from "@/features/portal/emails/portal-invitation"
import PortalMessageEmail from "@/features/portal/emails/portal-message"
import { noticeTexts, type NoticeKind } from "@/features/portal/lib/notice-texts"
import { sendEmail } from "@/lib/email/send-email"

export type { NoticeKind }

// Names are free text, the subject has to stay a single line.
const singleLine = (text: string) => text.replace(/\s+/g, " ")

export function sendPortalInvitation({
  access,
  organizationName,
  url,
}: {
  access: { id: string; email: string; expiresAt: Date }
  organizationName: string
  url: string
}) {
  return sendEmail({
    to: access.email,
    subject: singleLine(`Mandantenportal von ${organizationName}`),
    template: <PortalInvitationEmail organizationName={organizationName} url={url} />,
    idempotencyKey: `portal-invitation/${access.id}/${access.expiresAt.getTime()}`,
    category: "portal-invitation",
  })
}

/** Tells everyone that there is something new. A failed email never fails the work itself. */
export async function sendMessageNotices({
  messageId,
  recipients,
  sender,
  kind,
  url,
}: {
  messageId: string
  recipients: Array<{ userId: string; email: string }>
  sender: string
  kind: NoticeKind
  url: string
}) {
  const results = await Promise.allSettled(
    recipients.map(({ userId, email }) =>
      sendEmail({
        to: email,
        subject: singleLine(`${noticeTexts[kind].subject} von ${sender}`),
        template: <PortalMessageEmail sender={sender} kind={kind} url={url} />,
        idempotencyKey: `portal-message/${messageId}/${userId}`,
        category: "portal-message",
      })
    )
  )
  for (const result of results) {
    if (result.status === "rejected") console.error("Portal notice failed", result.reason)
  }
}
