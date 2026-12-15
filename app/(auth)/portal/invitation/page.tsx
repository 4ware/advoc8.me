import type { Metadata } from "next"
import { getAuthSecret } from "@/features/auth/lib/auth"
import { getSession } from "@/features/auth/lib/session"
import { PortalInvitation } from "@/features/portal/components/portal-invitation"
import { findPortalInvitation, hasAccount } from "@/features/portal/lib/portal-access"
import { getDb } from "@/lib/db"

export const metadata: Metadata = {
  title: "Mandantenportal — advoc8.me",
  // The address contains the invitation token.
  referrer: "no-referrer",
}

/** Target of the links in portal invitations. */
export default async function PortalInvitationPage({
  searchParams,
}: PageProps<"/portal/invitation">) {
  const { id, token } = await searchParams
  const db = getDb()
  const [invitation, session] = await Promise.all([
    findPortalInvitation(db, getAuthSecret(), id, token),
    getSession(),
  ])
  return (
    <PortalInvitation
      invitation={
        invitation && {
          id: invitation.id,
          email: invitation.email,
          organizationName: invitation.organizationName,
          hasAccount: await hasAccount(db, invitation.email),
        }
      }
      token={typeof token === "string" ? token : ""}
      currentEmail={session?.user.email}
    />
  )
}
