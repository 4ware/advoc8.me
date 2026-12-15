import {
  CalendarDaysIcon,
  FileTextIcon,
  FolderClosedIcon,
  LayoutDashboardIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"
import type { DashboardSection } from "@/features/dashboard/types/dashboard"

export const dashboardSections: Array<{ name: DashboardSection; icon: LucideIcon }> = [
  { name: "Übersicht", icon: LayoutDashboardIcon },
  { name: "Akten", icon: FolderClosedIcon },
  { name: "Mandanten", icon: UsersIcon },
  { name: "Kalender", icon: CalendarDaysIcon },
  { name: "Dokumente", icon: FileTextIcon },
]
