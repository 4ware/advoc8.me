import type { Metadata } from "next"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { Documents } from "@/features/documents/components/documents"

export const metadata: Metadata = { title: "Dokumente — advoc8.me" }

export default async function DocumentsPage() {
  const { user, workspace } = await requireWorkspace()
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Dokumente" activeHref="/documents">
      <Documents view="documents" />
    </WorkspaceShell>
  )
}
