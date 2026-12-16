import { Building2Icon, ChartNoAxesColumnIcon, MessagesSquareIcon, UserCogIcon, WorkflowIcon } from "lucide-react"
import Link from "next/link"
import { Logo } from "@/components/logo"
import { workspaceNavigation } from "@/features/dashboard/lib/navigation"
import type { Workspace } from "@/features/dashboard/types/dashboard"

const roles: Record<string, string> = {
  owner: "Inhaber",
  admin: "Administration",
  member: "Mitglied",
}

export function WorkspaceSidebar({
  activeHref,
  workspace,
}: {
  activeHref: string
  workspace: Workspace | null
}) {
  // Without a Kanzlei there is nothing but the portal, which is for clients.
  const items = workspace
    ? [
        ...workspaceNavigation,
        ...(workspace.canManageTeam
          ? [
              {
                id: "controlling",
                label: "Controlling",
                href: "/controlling",
                icon: ChartNoAxesColumnIcon,
              },
              {
                id: "automation",
                label: "Automatisierung",
                href: "/automation",
                icon: WorkflowIcon,
              },
              { id: "team", label: "Team", href: "/team", icon: UserCogIcon },
              {
                id: "organization",
                label: "Kanzlei",
                href: "/organization",
                icon: Building2Icon,
              },
            ]
          : []),
      ]
    : [{ id: "portal", label: "Mandantenportal", href: "/portal", icon: MessagesSquareIcon }]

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
        aria-label={workspace ? "Kanzlei-Navigation" : "Navigation"}
        className="mt-5 flex flex-col gap-1 max-[760px]:flex-row max-[760px]:overflow-x-auto"
      >
        {items.map(({ id, label, href, icon: Icon }) => (
          <Link
            key={id}
            href={href}
            aria-current={href === activeHref ? "page" : undefined}
            className="flex items-center gap-3 rounded-[6px] px-3 py-2.5 text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  )
}
