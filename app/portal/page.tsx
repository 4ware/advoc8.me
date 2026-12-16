import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getSession } from "@/features/auth/lib/session"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { getWorkspace } from "@/features/dashboard/lib/get-workspace"
import { Portal } from "@/features/portal/components/portal"
import { getPortalTab } from "@/features/portal/lib/tabs"

export const metadata: Metadata = { title: "Mandantenportal — advoc8.me" }

/** For clients; `?client=` and `?tab=` choose what is shown. Members of a Kanzlei can be clients of another one, too. */
export default async function PortalPage({ searchParams }: PageProps<"/portal">) {
  const [{ client, tab }, session] = await Promise.all([searchParams, getSession()])
  if (!session) redirect("/login")
  const { name, email } = session.user
  return (
    <WorkspaceShell
      user={{ name, email }}
      workspace={await getWorkspace(session.user.id, session.session.activeOrganizationId)}
      title="Mandantenportal"
      activeHref="/portal"
    >
      <Portal clientId={typeof client === "string" ? client : undefined} tab={getPortalTab(tab)} />
    </WorkspaceShell>
  )
}
