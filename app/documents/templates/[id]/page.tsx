import type { Metadata } from "next"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { EditTemplate } from "@/features/documents/components/template-form"

export const metadata: Metadata = { title: "Vorlage — advoc8.me" }

export default async function TemplatePage({ params }: PageProps<"/documents/templates/[id]">) {
  const [{ id }, { user, workspace }] = await Promise.all([params, requireWorkspace()])
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Dokumente" activeHref="/documents">
      <EditTemplate templateId={id} />
    </WorkspaceShell>
  )
}
