import {
  CalendarDaysIcon,
  FileTextIcon,
  FolderClosedIcon,
  LayoutDashboardIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"
import type { DashboardSection } from "@/features/dashboard/types/dashboard"

export const dashboardSections: Array<{
  id: DashboardSection
  label: string
  href: string
  icon: LucideIcon
}> = [
  {
    id: "overview",
    label: "Übersicht",
    href: "/dashboard",
    icon: LayoutDashboardIcon,
  },
  {
    id: "cases",
    label: "Akten",
    href: "/dashboard?section=cases",
    icon: FolderClosedIcon,
  },
  {
    id: "clients",
    label: "Mandanten",
    href: "/dashboard?section=clients",
    icon: UsersIcon,
  },
  {
    id: "calendar",
    label: "Kalender",
    href: "/dashboard?section=calendar",
    icon: CalendarDaysIcon,
  },
  {
    id: "documents",
    label: "Dokumente",
    href: "/dashboard?section=documents",
    icon: FileTextIcon,
  },
]

/** The section from the address; the overview for anything unknown. */
export function getDashboardSection(value: unknown) {
  return (
    dashboardSections.find(({ id }) => id === value) ?? dashboardSections[0]
  )
}
