import type { Metadata } from "next"
import { PageHeading } from "@/components/page-heading"
import { AiSettingsPanel } from "@/features/ai/components/ai-settings-panel"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { WorkflowPanel } from "@/features/workflows/components/workflow-panel"

export const metadata: Metadata = { title: "Automatisierung — advoc8.me" }

export default async function AutomationPage() {
  const { user, workspace } = await requireWorkspace()
  return (
    <WorkspaceShell
      user={user}
      workspace={workspace}
      title="Automatisierung"
      activeHref="/automation"
    >
      <PageHeading title="Automatisierung" description="Workflows und KI-Unterstützung." />
      <div className="mt-7 flex max-w-3xl flex-col gap-5">
        <WorkflowPanel />
        {workspace.canManageTeam ? <AiSettingsPanel /> : null}
      </div>
    </WorkspaceShell>
  )
}
