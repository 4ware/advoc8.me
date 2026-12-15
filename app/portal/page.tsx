import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getSession } from "@/features/auth/lib/session"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { getWorkspace } from "@/features/dashboard/lib/get-workspace"
import { Portal } from "@/features/portal/components/portal"

export const metadata: Metadata = { title: "Mandantenportal — advoc8.me" }

/** For clients. Members of a Kanzlei can be clients of another one, too. */
export default async function PortalPage() {
  const session = await getSession()
  if (!session) redirect("/login")
  const { name, email } = session.user
  return (
    <WorkspaceShell
      user={{ name, email }}
      workspace={await getWorkspace(session.user.id, session.session.activeOrganizationId)}
      title="Mandantenportal"
      activeHref="/portal"
    >
      <Portal />
    </WorkspaceShell>
  )
}
