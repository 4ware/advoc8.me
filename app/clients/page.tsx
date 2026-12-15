import type { Metadata } from "next"
import { ClientList } from "@/features/clients/components/client-list"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"

export const metadata: Metadata = { title: "Mandanten — advoc8.me" }

export default async function ClientsPage() {
  const { user, workspace } = await requireWorkspace()
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Mandanten" activeHref="/clients">
      <ClientList />
    </WorkspaceShell>
  )
}
