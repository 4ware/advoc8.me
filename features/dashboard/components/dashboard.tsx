import {
  CalendarDaysIcon,
  FileTextIcon,
  FolderClosedIcon,
  UsersIcon,
} from "lucide-react"
import { DashboardPanel } from "@/features/dashboard/components/dashboard-panel"
import { DashboardStats } from "@/features/dashboard/components/dashboard-stats"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { getDashboardSection } from "@/features/dashboard/lib/sections"
import type {
  DashboardSection,
  Workspace,
} from "@/features/dashboard/types/dashboard"

/** The logged-in workspace, laid out like the demo on the landing page. */
export function Dashboard({
  user,
  workspace,
  greeting,
  date,
  section = "overview",
}: {
  user: { name: string; email: string }
  workspace: Workspace | null
  greeting: string
  date: string
  section?: DashboardSection
}) {
  const { label, href } = getDashboardSection(section)
  const isOverview = section === "overview"

  return (
    <WorkspaceShell
      user={user}
      workspace={workspace}
      title={label}
      activeHref={href}
    >
      <p className="text-xs tracking-[1px] text-muted-foreground uppercase">
        {date}
      </p>
      <h1 className="my-1.5 font-heading text-[28px] font-semibold tracking-[-0.8px]">
        {isOverview ? `${greeting}, ${user.name}` : label}
        <span className="text-secondary-foreground">.</span>
      </h1>
      <p className="text-sm text-muted-foreground">
        {isOverview
          ? "Alles bereit für einen guten Kanzleitag."
          : "Ihre Kanzlei. Klar organisiert."}
      </p>
      <div className="mt-7 flex flex-col gap-5">
        {isOverview ? <DashboardStats /> : null}
        {isOverview || section === "cases" ? (
          <DashboardPanel
            icon={FolderClosedIcon}
            title="Zuletzt bearbeitete Akten"
            empty="Noch keine Akten."
          />
        ) : null}
        {isOverview || section === "calendar" ? (
          <DashboardPanel
            icon={CalendarDaysIcon}
            title="Heute im Blick"
            empty="Keine Termine oder Fristen für heute."
          />
        ) : null}
        {section === "clients" ? (
          <DashboardPanel
            icon={UsersIcon}
            title="Mandanten"
            empty="Noch keine Mandanten."
          />
        ) : null}
        {section === "documents" ? (
          <DashboardPanel
            icon={FileTextIcon}
            title="Dokumente"
            empty="Noch keine Dokumente."
          />
        ) : null}
      </div>
    </WorkspaceShell>
  )
}
