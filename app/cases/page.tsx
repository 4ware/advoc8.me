import type { Metadata } from "next"
import { CaseList } from "@/features/cases/components/case-list"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"

export const metadata: Metadata = { title: "Akten — advoc8.me" }

export default async function CasesPage() {
  const { user, workspace } = await requireWorkspace()
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Akten" activeHref="/cases">
      <CaseList />
    </WorkspaceShell>
  )
}
