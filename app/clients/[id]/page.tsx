import type { Metadata } from "next"
import { ClientView } from "@/features/clients/components/client-view"
import { getClientTab } from "@/features/clients/lib/tabs"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"

// Never the client's name: titles end up in the browser's history.
export const metadata: Metadata = { title: "Mandant — advoc8.me" }

export default async function ClientPage({
  params,
  searchParams,
}: PageProps<"/clients/[id]">) {
  const [{ id }, { tab }, { user, workspace }] = await Promise.all([
    params,
    searchParams,
    requireWorkspace(),
  ])
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Mandanten" activeHref="/clients">
      <ClientView clientId={id} tab={getClientTab(tab)} />
    </WorkspaceShell>
  )
}
