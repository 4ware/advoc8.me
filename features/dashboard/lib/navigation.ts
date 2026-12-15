import {
  CalendarDaysIcon,
  Clock3Icon,
  FileTextIcon,
  FolderClosedIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  ListChecksIcon,
  ReceiptTextIcon,
  UsersIcon,
} from "lucide-react"

/** The sidebar of the workspace. */
export const workspaceNavigation = [
  { id: "overview", label: "Übersicht", href: "/dashboard", icon: LayoutDashboardIcon },
  { id: "cases", label: "Akten", href: "/cases", icon: FolderClosedIcon },
  { id: "clients", label: "Mandanten", href: "/clients", icon: UsersIcon },
  { id: "tasks", label: "Fristen und Aufgaben", href: "/tasks", icon: ListChecksIcon },
  { id: "documents", label: "Dokumente", href: "/documents", icon: FileTextIcon },
  { id: "calendar", label: "Kalender", href: "/calendar", icon: CalendarDaysIcon },
  { id: "times", label: "Zeiten", href: "/times", icon: Clock3Icon },
  { id: "billing", label: "Abrechnung", href: "/billing", icon: ReceiptTextIcon },
  { id: "versions", label: "Änderungen", href: "/versions", icon: HistoryIcon },
]
