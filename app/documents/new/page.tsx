import type { Metadata } from "next"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { findClientName } from "@/features/clients/lib/client-access"
import { NewDocument } from "@/features/documents/components/new-document"
import { getDb } from "@/lib/db"

export const metadata: Metadata = { title: "Dokument erstellen — advoc8.me" }

export default async function NewDocumentPage({ searchParams }: PageProps<"/documents/new">) {
  const [{ client, template }, { user, workspace }] = await Promise.all([
    searchParams,
    requireWorkspace(),
  ])
  const clientName =
    typeof client === "string" ? await findClientName(getDb(), workspace.id, client) : null
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Dokumente" activeHref="/documents">
      <NewDocument
        client={clientName !== null && typeof client === "string" ? { id: client, name: clientName } : null}
        templateId={typeof template === "string" ? template : ""}
      />
    </WorkspaceShell>
  )
}
