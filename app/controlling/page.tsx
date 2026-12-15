import type { Metadata } from "next"
import { getToday } from "@/features/clients/lib/retention"
import { Controlling } from "@/features/controlling/components/controlling"
import { parseView } from "@/features/controlling/lib/view"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"

export const metadata: Metadata = { title: "Controlling — advoc8.me" }

export default async function ControllingPage({ searchParams }: PageProps<"/controlling">) {
  const [params, { user, workspace }] = await Promise.all([searchParams, requireWorkspace()])
  const today = getToday()
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Controlling" activeHref="/controlling">
      {workspace.canManageTeam ? (
        <Controlling view={parseView(params, today)} today={today} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Das Controlling sehen nur Inhaber und Administration.
        </p>
      )}
    </WorkspaceShell>
  )
}
