import type { Metadata } from "next"
import { z } from "zod"
import { findContext } from "@/features/cases/lib/find-context"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { NewTask } from "@/features/tasks/components/new-task"
import { taskKinds } from "@/features/tasks/types/task"
import { getDb } from "@/lib/db"

export const metadata: Metadata = { title: "Eintrag anlegen — advoc8.me" }

/** `?client=`, `?case=`, `?kind=` and `?date=` fill in what is already known. */
export default async function NewTaskPage({ searchParams }: PageProps<"/tasks/new">) {
  const [params, { userId, user, workspace }] = await Promise.all([
    searchParams,
    requireWorkspace(),
  ])
  const { clientId, clientName, caseId } = await findContext(getDb(), workspace.id, params)
  return (
    <WorkspaceShell
      user={user}
      workspace={workspace}
      title="Fristen und Aufgaben"
      activeHref="/tasks"
    >
      <NewTask
        defaults={{
          kind: taskKinds.find((kind) => kind === params.kind) ?? "task",
          clientId,
          caseId,
          dueOn: z.iso.date().safeParse(params.date).data ?? "",
          assigneeUserId: userId,
        }}
        clientName={clientName}
      />
    </WorkspaceShell>
  )
}
