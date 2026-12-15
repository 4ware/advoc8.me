import type { Metadata } from "next"
import { NewClient } from "@/features/clients/components/new-client"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"

export const metadata: Metadata = { title: "Mandant anlegen — advoc8.me" }

export default async function NewClientPage() {
  const { user, workspace } = await requireWorkspace()
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Mandanten" activeHref="/clients">
      <NewClient />
    </WorkspaceShell>
  )
}
