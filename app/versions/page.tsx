import type { Metadata } from "next"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { Versions } from "@/features/versions/components/versions"

export const metadata: Metadata = { title: "Änderungen — advoc8.me" }

export default async function VersionsPage() {
  const { user, workspace } = await requireWorkspace()
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Änderungen" activeHref="/versions">
      <Versions />
    </WorkspaceShell>
  )
}
