"use client"

import { useQueryClient } from "@tanstack/react-query"
import { LogOutIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { useLogout } from "@/features/auth/hooks/use-auth-mutations"
import { dashboardSections } from "@/features/dashboard/lib/sections"
import type { DashboardSection, Workspace } from "@/features/dashboard/types/dashboard"

const roles: Record<string, string> = {
  owner: "Inhaber",
  admin: "Administration",
  member: "Mitglied",
}

export function DashboardSidebar({
  section,
  onSectionChange,
  workspace,
}: {
  section: DashboardSection
  onSectionChange: (section: DashboardSection) => void
  workspace: Workspace | null
}) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const logout = useLogout()

  const handleLogout = () =>
    logout.mutate(undefined, {
      onSuccess: () => {
        // Nothing of this user may stay behind for the next one.
        queryClient.clear()
        router.replace("/login")
        router.refresh()
      },
    })

  return (
    <aside className="sticky top-0 flex h-svh w-[248px] shrink-0 flex-col border-r bg-[color-mix(in_srgb,var(--muted)_50%,var(--card))] p-5 max-[760px]:static max-[760px]:h-auto max-[760px]:w-full max-[760px]:border-r-0 max-[760px]:border-b">
      <Logo size="sm" />
      {workspace ? (
        <div className="mt-5 flex items-center gap-3 border-y py-4 text-sm font-semibold">
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-[6px] border bg-wash"
          >
            {workspace.name[0]?.toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate" title={workspace.name}>
              {workspace.name}
            </p>
            <p className="text-xs font-normal text-muted-foreground">
              {roles[workspace.role] ?? workspace.role}
            </p>
          </div>
        </div>
      ) : null}
      <nav
        aria-label="Kanzlei-Navigation"
        className="mt-5 flex flex-col gap-1 max-[760px]:flex-row max-[760px]:overflow-x-auto"
      >
        {dashboardSections.map(({ name, icon: Icon }) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === section}
            onClick={() => onSectionChange(name)}
            className="flex cursor-pointer items-center gap-3 rounded-[6px] px-3 py-2.5 text-left text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            {name}
          </button>
        ))}
      </nav>
      <div className="mt-auto pt-5 max-[760px]:absolute max-[760px]:top-3.5 max-[760px]:right-4 max-[760px]:pt-0">
        {logout.error ? (
          <p role="alert" className="mb-2 text-xs text-destructive">
            Abmelden fehlgeschlagen.
          </p>
        ) : null}
        <Button
          variant="ghost"
          disabled={logout.isPending}
          className="w-full justify-start gap-3 px-3 text-muted-foreground"
          onClick={handleLogout}
        >
          <LogOutIcon />
          Abmelden
        </Button>
      </div>
    </aside>
  )
}
