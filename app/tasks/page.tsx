import type { Metadata } from "next"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { Tasks } from "@/features/tasks/components/tasks"
import { getTaskView } from "@/features/tasks/lib/views"

export const metadata: Metadata = { title: "Fristen und Aufgaben — advoc8.me" }

export default async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const [{ view, assignee }, { userId, user, workspace }] = await Promise.all([
    searchParams,
    requireWorkspace(),
  ])
  return (
    <WorkspaceShell
      user={user}
      workspace={workspace}
      title="Fristen und Aufgaben"
      activeHref="/tasks"
    >
      <Tasks
        view={getTaskView(view)}
        currentUserId={userId}
        assignee={typeof assignee === "string" ? assignee : undefined}
      />
    </WorkspaceShell>
  )
}
