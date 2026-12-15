import type { Metadata } from "next"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { DocumentView } from "@/features/documents/components/document-view"

export const metadata: Metadata = { title: "Dokument — advoc8.me" }

export default async function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  const [{ id }, { user, workspace }] = await Promise.all([params, requireWorkspace()])
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Dokumente" activeHref="/documents">
      <DocumentView documentId={id} />
    </WorkspaceShell>
  )
}
