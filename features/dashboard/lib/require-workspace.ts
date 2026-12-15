import { redirect } from "next/navigation"
import { getSession } from "@/features/auth/lib/session"
import { getWorkspace } from "@/features/dashboard/lib/get-workspace"

/** For pages of the Kanzlei; everyone else is sent to where they belong. */
export async function requireWorkspace() {
  const session = await getSession()
  if (!session) redirect("/login")
  const workspace = await getWorkspace(
    session.user.id,
    session.session.activeOrganizationId
  )
  if (!workspace) redirect("/dashboard")
  return {
    userId: session.user.id,
    user: { name: session.user.name, email: session.user.email },
    workspace,
  }
}
