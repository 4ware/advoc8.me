import { and, eq, isNotNull, or } from "drizzle-orm"
import { sendMessageNotices, type NoticeKind } from "@/features/portal/lib/portal-emails"
import type { Database } from "@/lib/db"
import { clientPortalAccess, member, organization, user } from "@/lib/db/schema"

type NoticeContext = { db: Database; baseURL: string }
type Notice = {
  kind: NoticeKind
  /** The same id never sends the same email twice. */
  noticeId: string
  /** Where the link leads, next to the client. */
  tab: string
}

/** Tells the client's portal users that there is something new to see. */
export async function notifyPortalUsers(
  { db, baseURL }: NoticeContext,
  { organizationId }: { organizationId: string },
  clientId: string,
  { kind, noticeId, tab }: Notice
) {
  const [recipients, [{ name }]] = await Promise.all([
    db
      .select({ userId: user.id, email: user.email })
      .from(clientPortalAccess)
      .innerJoin(user, eq(user.id, clientPortalAccess.userId))
      .where(
        and(eq(clientPortalAccess.clientId, clientId), isNotNull(clientPortalAccess.acceptedAt))
      ),
    db
      .select({ name: organization.name })
      .from(organization)
      .where(eq(organization.id, organizationId)),
  ])
  await sendMessageNotices({
    messageId: noticeId,
    recipients,
    sender: name,
    kind,
    url: new URL(`/portal?client=${clientId}&tab=${tab}`, baseURL).toString(),
  })
}

/** Tells the responsible colleague, or the owners if there is none (any more). */
export async function notifyStaff(
  { db, baseURL }: NoticeContext,
  target: {
    id: string
    name: string
    organizationId: string
    responsibleUserId: string | null
  },
  { kind, noticeId, tab }: Notice
) {
  const staff = await db
    .select({ userId: user.id, email: user.email })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(
      and(
        eq(member.organizationId, target.organizationId),
        or(eq(member.role, "owner"), eq(user.id, target.responsibleUserId ?? ""))
      )
    )
  const responsible = staff.filter(({ userId }) => userId === target.responsibleUserId)
  await sendMessageNotices({
    messageId: noticeId,
    recipients: responsible.length ? responsible : staff,
    sender: target.name,
    kind,
    url: new URL(`/clients/${target.id}?tab=${tab}`, baseURL).toString(),
  })
}
