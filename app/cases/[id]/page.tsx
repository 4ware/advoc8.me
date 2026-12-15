import type { Metadata } from "next"
import { CaseView } from "@/features/cases/components/case-view"
import { getCaseTab } from "@/features/cases/lib/tabs"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"

// Never the case's title: titles end up in the browser's history.
export const metadata: Metadata = { title: "Akte — advoc8.me" }

export default async function CasePage({ params, searchParams }: PageProps<"/cases/[id]">) {
  const [{ id }, { tab }, { user, workspace }] = await Promise.all([
    params,
    searchParams,
    requireWorkspace(),
  ])
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Akten" activeHref="/cases">
      <CaseView caseId={id} tab={getCaseTab(tab)} />
    </WorkspaceShell>
  )
}
