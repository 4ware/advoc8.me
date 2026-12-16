import type { Metadata } from "next"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { findContext } from "@/features/cases/lib/find-context"
import { NewDocument } from "@/features/documents/components/new-document"
import { findDocumentTitle } from "@/features/documents/lib/document-service"
import { getDb } from "@/lib/db"

export const metadata: Metadata = { title: "Dokument erstellen — advoc8.me" }

export default async function NewDocumentPage({ searchParams }: PageProps<"/documents/new">) {
  const [params, { user, workspace }] = await Promise.all([
    searchParams,
    requireWorkspace(),
  ])
  const { clientId, clientName, caseId } = await findContext(getDb(), workspace.id, params)
  const replyTitle =
    typeof params.reply === "string"
      ? await findDocumentTitle(getDb(), workspace.id, params.reply)
      : null
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Dokumente" activeHref="/documents">
      <NewDocument
        client={clientId ? { id: clientId, name: clientName } : null}
        caseId={caseId}
        replyTo={replyTitle ? { id: String(params.reply), title: replyTitle } : null}
        templateId={typeof params.template === "string" ? params.template : ""}
      />
    </WorkspaceShell>
  )
}
