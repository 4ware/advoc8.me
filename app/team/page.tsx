import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getSession } from "@/features/auth/lib/session"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { getWorkspace } from "@/features/dashboard/lib/get-workspace"
import { Team } from "@/features/team/components/team"

export const metadata: Metadata = { title: "Team — advoc8.me" }

export default async function TeamPage() {
  const session = await getSession()
  if (!session) redirect("/login")
  const workspace = await getWorkspace(
    session.user.id,
    session.session.activeOrganizationId
  )
  if (!workspace?.canManageTeam) redirect("/dashboard")

  const { name, email } = session.user
  return (
    <WorkspaceShell
      user={{ name, email }}
      workspace={workspace}
      title="Team"
      activeHref="/team"
    >
      <Team />
    </WorkspaceShell>
  )
}
