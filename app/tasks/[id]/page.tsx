import type { Metadata } from "next"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { TaskView } from "@/features/tasks/components/task-view"

export const metadata: Metadata = { title: "Eintrag — advoc8.me" }

export default async function TaskPage({ params }: PageProps<"/tasks/[id]">) {
  const [{ id }, { user, workspace }] = await Promise.all([params, requireWorkspace()])
  return (
    <WorkspaceShell
      user={user}
      workspace={workspace}
      title="Fristen und Aufgaben"
      activeHref="/tasks"
    >
      <TaskView taskId={id} />
    </WorkspaceShell>
  )
}
