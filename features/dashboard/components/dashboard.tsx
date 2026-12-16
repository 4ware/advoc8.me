import { SuggestionsPanel } from "@/features/ai/components/suggestions-panel"
import { DashboardStats } from "@/features/dashboard/components/dashboard-stats"
import { RecentCasesPanel } from "@/features/dashboard/components/recent-cases-panel"
import { TodayPanel } from "@/features/dashboard/components/today-panel"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { PortalNewsPanel } from "@/features/portal/components/portal-news"
import type { Workspace } from "@/features/dashboard/types/dashboard"

/** The logged-in workspace, laid out like the demo on the landing page. */
export function Dashboard({
  user,
  workspace,
  greeting,
  date,
}: {
  user: { name: string; email: string }
  workspace: Workspace | null
  greeting: string
  date: string
}) {
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Übersicht" activeHref="/dashboard">
      <p className="text-xs tracking-[1px] text-muted-foreground uppercase">
        {date}
      </p>
      <h1 className="my-1.5 font-heading text-[28px] font-semibold tracking-[-0.8px]">
        {greeting}, {user.name}
        <span className="text-secondary-foreground">.</span>
      </h1>
      <p className="text-sm text-muted-foreground">
        Alles bereit für einen guten Kanzleitag.
      </p>
      {workspace ? (
        <div className="mt-7 flex flex-col gap-5">
          <DashboardStats />
          <SuggestionsPanel />
          <PortalNewsPanel />
          <RecentCasesPanel />
          <TodayPanel />
        </div>
      ) : null}
    </WorkspaceShell>
  )
}
