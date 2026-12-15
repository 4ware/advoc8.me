import type { Metadata } from "next"
import { NewClient } from "@/features/clients/components/new-client"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"

export const metadata: Metadata = { title: "Mandant anlegen — advoc8.me" }

export default async function NewClientPage() {
  return (
    <WorkspaceShell {...await requireWorkspace()} title="Mandanten" activeHref="/clients">
      <NewClient />
    </WorkspaceShell>
  )
}
