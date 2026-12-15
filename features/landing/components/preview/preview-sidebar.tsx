import {
  CalendarDaysIcon,
  ChevronDownIcon,
  FileTextIcon,
  FolderClosedIcon,
  LayoutDashboardIcon,
  ShieldCheckIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"
import { Logo } from "@/components/logo"
import { previewNav } from "@/features/landing/lib/content"
import type { PreviewSection } from "@/features/landing/types/landing"

const navIcons: Record<PreviewSection, LucideIcon> = {
  Übersicht: LayoutDashboardIcon,
  Akten: FolderClosedIcon,
  Mandanten: UsersIcon,
  Kalender: CalendarDaysIcon,
  Dokumente: FileTextIcon,
}

/**
 * Sidebar of the illustrative product preview: logo, workspace and the
 * navigation that switches the dashboard's area.
 */
export function PreviewSidebar({
  section,
  onSectionChange,
}: {
  section: PreviewSection
  onSectionChange: (section: PreviewSection) => void
}) {
  return (
    <aside className="flex w-[139px] shrink-0 flex-col border-r bg-[color-mix(in_srgb,var(--muted)_50%,var(--card))] px-[11px] pt-[19px] pb-3 group-data-expanded/dash:w-[170px] max-[760px]:group-data-expanded/dash:w-[140px]">
      <Logo size="xs" className="pl-1" />
      <div className="mt-[15px] flex items-center gap-[7px] border-y px-1 py-[11px] text-[8px] font-semibold">
        <span aria-hidden="true" className="rounded-[4px] border bg-wash px-[7px] py-1.5">
          K
        </span>
        <div>
          Kanzlei Westend
          <span className="mt-0.5 block text-[7px] font-normal text-muted-foreground">
            Ihr Arbeitsbereich
          </span>
        </div>
        <ChevronDownIcon aria-hidden="true" className="ml-auto size-[11px] shrink-0" />
      </div>
      <nav aria-label="Vorschau-Navigation" className="mt-3.5 flex flex-col gap-1">
        {previewNav.map((item) => {
          const Icon = navIcons[item]
          return (
            <button
              key={item}
              type="button"
              aria-pressed={item === section}
              onClick={() => onSectionChange(item)}
              className="flex cursor-pointer items-center gap-2 rounded-[4px] px-2 py-[9px] text-left text-[8px] text-muted-foreground outline-none group-data-expanded/dash:p-3 group-data-expanded/dash:text-[11px] focus-visible:ring-2 focus-visible:ring-ring/50 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            >
              <Icon aria-hidden="true" className="size-3.5 shrink-0" />
              {item}
              {item === "Akten" ? (
                <span
                  aria-hidden="true"
                  className="ml-auto rounded-[3px] bg-wash px-1 py-px text-[7px] text-heading"
                >
                  24
                </span>
              ) : null}
            </button>
          )
        })}
      </nav>
      <p className="mt-auto flex gap-[5px] px-[5px] pt-8 text-[7px] text-muted-foreground">
        <ShieldCheckIcon aria-hidden="true" className="size-3.5 shrink-0" />
        Offen. Sicher. Ihrs.
      </p>
    </aside>
  )
}
