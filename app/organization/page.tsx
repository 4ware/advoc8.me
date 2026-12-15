import type { Metadata } from "next"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { OrganizationView } from "@/features/organization/components/organization-view"

export const metadata: Metadata = { title: "Kanzlei — advoc8.me" }

export default async function OrganizationPage() {
  const { user, workspace } = await requireWorkspace()
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Kanzlei" activeHref="/organization">
      <OrganizationView name={workspace.name} canManage={workspace.canManageTeam} />
    </WorkspaceShell>
  )
}
