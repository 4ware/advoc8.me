import type { Metadata } from "next"
import { getAuthSecret } from "@/features/auth/lib/auth"
import { getSession } from "@/features/auth/lib/session"
import { Invitation } from "@/features/team/components/invitation"
import { getInvitation } from "@/features/team/lib/get-invitation"
import { getDb } from "@/lib/db"

export const metadata: Metadata = {
  title: "Einladung — advoc8.me",
  // The address contains the invitation token.
  referrer: "no-referrer",
}

/** Target of the links in invitation emails. */
export default async function InvitationPage({ searchParams }: PageProps<"/invitation">) {
  const { id, token } = await searchParams
  const [invitation, session] = await Promise.all([
    getInvitation(getDb(), getAuthSecret(), id, token),
    getSession(),
  ])
  return (
    <Invitation
      invitation={invitation}
      token={typeof token === "string" ? token : ""}
      currentEmail={session?.user.email}
    />
  )
}
