"use client"

import * as React from "react"
import { CalendarDaysIcon, FileTextIcon, FolderClosedIcon, UsersIcon } from "lucide-react"
import { ThemeSwitcher } from "@/components/theme-switcher"
import { DashboardPanel } from "@/features/dashboard/components/dashboard-panel"
import { DashboardSidebar } from "@/features/dashboard/components/dashboard-sidebar"
import { DashboardStats } from "@/features/dashboard/components/dashboard-stats"
import { getInitials } from "@/features/dashboard/lib/greeting"
import type { DashboardSection, Workspace } from "@/features/dashboard/types/dashboard"

/** The logged-in workspace, laid out like the demo on the landing page. */
export function Dashboard({
  userName,
  workspace,
  greeting,
  date,
}: {
  userName: string
  workspace: Workspace | null
  greeting: string
  date: string
}) {
  const [section, setSection] = React.useState<DashboardSection>("Übersicht")
  const isOverview = section === "Übersicht"

  return (
    <div className="flex min-h-svh text-heading max-[760px]:flex-col">
      <DashboardSidebar section={section} onSectionChange={setSection} workspace={workspace} />
      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between border-b px-8 text-sm max-[760px]:hidden">
          <span>{section}</span>
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            <span
              title={userName}
              className="grid size-9 place-items-center rounded-full bg-wash text-xs font-semibold"
            >
              <span aria-hidden="true">{getInitials(userName)}</span>
              <span className="sr-only">{userName}</span>
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-[1200px] p-8 max-[760px]:p-5">
          <p className="text-xs tracking-[1px] text-muted-foreground uppercase">{date}</p>
          <h1 className="my-1.5 font-heading text-[28px] font-semibold tracking-[-0.8px]">
            {isOverview ? `${greeting}, ${userName}` : section}
            <span className="text-secondary-foreground">.</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {isOverview
              ? "Alles bereit für einen guten Kanzleitag."
              : "Ihre Kanzlei. Klar organisiert."}
          </p>
          <div className="mt-7 flex flex-col gap-5">
            {isOverview ? <DashboardStats /> : null}
            {isOverview || section === "Akten" ? (
              <DashboardPanel
                icon={FolderClosedIcon}
                title="Zuletzt bearbeitete Akten"
                empty="Noch keine Akten."
              />
            ) : null}
            {isOverview || section === "Kalender" ? (
              <DashboardPanel
                icon={CalendarDaysIcon}
                title="Heute im Blick"
                empty="Keine Termine oder Fristen für heute."
              />
            ) : null}
            {section === "Mandanten" ? (
              <DashboardPanel icon={UsersIcon} title="Mandanten" empty="Noch keine Mandanten." />
            ) : null}
            {section === "Dokumente" ? (
              <DashboardPanel icon={FileTextIcon} title="Dokumente" empty="Noch keine Dokumente." />
            ) : null}
          </div>
        </main>
      </div>
    </div>
  )
}
