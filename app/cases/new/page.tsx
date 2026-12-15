import type { Metadata } from "next"
import { NewCase } from "@/features/cases/components/new-case"
import { findContext } from "@/features/cases/lib/find-context"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { getDb } from "@/lib/db"

export const metadata: Metadata = { title: "Akte anlegen — advoc8.me" }

/** `?client=` fills in the client. */
export default async function NewCasePage({ searchParams }: PageProps<"/cases/new">) {
  const [{ client }, { userId, user, workspace }] = await Promise.all([
    searchParams,
    requireWorkspace(),
  ])
  const { clientId, clientName } = await findContext(getDb(), workspace.id, { client })
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Akten" activeHref="/cases">
      <NewCase clientId={clientId} clientName={clientName} currentUserId={userId} />
    </WorkspaceShell>
  )
}
