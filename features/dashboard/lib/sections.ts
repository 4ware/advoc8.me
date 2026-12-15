import {
  CalendarDaysIcon,
  FileTextIcon,
  FolderClosedIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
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
    id: "documents",
    label: "Dokumente",
    href: "/dashboard?section=documents",
    icon: FileTextIcon,
  },
]

/** The sidebar: the dashboard's sections and the pages of their own. */
export const workspaceNavigation = dashboardSections.flatMap((section) =>
  section.id === "cases"
    ? [
        section,
        { id: "clients", label: "Mandanten", href: "/clients", icon: UsersIcon },
        { id: "tasks", label: "Fristen und Aufgaben", href: "/tasks", icon: ListChecksIcon },
        { id: "calendar", label: "Kalender", href: "/calendar", icon: CalendarDaysIcon },
      ]
    : [section]
)

/** The section from the address; the overview for anything unknown. */
export function getDashboardSection(value: unknown) {
  return (
    dashboardSections.find(({ id }) => id === value) ?? dashboardSections[0]
  )
}
