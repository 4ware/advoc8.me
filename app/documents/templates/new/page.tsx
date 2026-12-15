import type { Metadata } from "next"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { NewTemplate } from "@/features/documents/components/template-form"

export const metadata: Metadata = { title: "Vorlage anlegen — advoc8.me" }

export default async function NewTemplatePage() {
  const { user, workspace } = await requireWorkspace()
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Dokumente" activeHref="/documents">
      <NewTemplate />
    </WorkspaceShell>
  )
}
