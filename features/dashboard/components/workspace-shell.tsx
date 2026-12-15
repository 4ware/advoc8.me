import { ThemeSwitcher } from "@/components/theme-switcher"
import { RunningTimer } from "@/features/billing/components/running-timer"
import { WorkspaceSidebar } from "@/features/dashboard/components/workspace-sidebar"
import type { Workspace } from "@/features/dashboard/types/dashboard"
import { UserMenu } from "@/features/profile/components/user-menu"

/** Sidebar, title bar and user menu around every page of the Kanzlei. */
export function WorkspaceShell({
  user,
  workspace,
  title,
  activeHref,
  children,
}: {
  user: { name: string; email: string }
  workspace: Workspace | null
  title: string
  /** Address of the highlighted navigation item. */
  activeHref: string
  children: React.ReactNode
}) {
  return (
    <div className="relative flex min-h-svh text-heading max-[760px]:flex-col">
      <WorkspaceSidebar activeHref={activeHref} workspace={workspace} />
      <div className="absolute top-3.5 right-8 z-10 flex items-center gap-3 max-[760px]:right-4">
        {workspace ? <RunningTimer /> : null}
        <ThemeSwitcher />
        <UserMenu name={user.name} email={user.email} />
      </div>
      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center border-b px-8 text-sm max-[760px]:hidden">
          {title}
        </header>
        <main className="mx-auto max-w-[1200px] p-8 max-[760px]:p-5">{children}</main>
      </div>
    </div>
  )
}
