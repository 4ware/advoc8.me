import type { Metadata } from "next"
import { Times } from "@/features/billing/components/times"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"

export const metadata: Metadata = { title: "Zeiten — advoc8.me" }

export default async function TimesPage() {
  const { userId, user, workspace } = await requireWorkspace()
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Zeiten" activeHref="/times">
      <Times userId={userId} />
    </WorkspaceShell>
  )
}
