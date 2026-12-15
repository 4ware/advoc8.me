import type { Metadata } from "next"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { Documents } from "@/features/documents/components/documents"

export const metadata: Metadata = { title: "Vorlagen — advoc8.me" }

export default async function TemplatesPage() {
  const { user, workspace } = await requireWorkspace()
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Dokumente" activeHref="/documents">
      <Documents view="templates" />
    </WorkspaceShell>
  )
}
