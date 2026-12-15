import type { Metadata } from "next"
import { getToday } from "@/features/clients/lib/retention"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { Calendar } from "@/features/tasks/components/calendar"
import { getMonth } from "@/features/tasks/lib/calendar"

export const metadata: Metadata = { title: "Kalender — advoc8.me" }

export default async function CalendarPage({ searchParams }: PageProps<"/calendar">) {
  const [{ month }, { userId, user, workspace }] = await Promise.all([
    searchParams,
    requireWorkspace(),
  ])
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Kalender" activeHref="/calendar">
      <Calendar month={getMonth(month, getToday())} currentUserId={userId} />
    </WorkspaceShell>
  )
}
