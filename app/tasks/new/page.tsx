import type { Metadata } from "next"
import { z } from "zod"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { NewTask } from "@/features/tasks/components/new-task"
import { findClientName } from "@/features/clients/lib/client-access"
import { getDb } from "@/lib/db"

export const metadata: Metadata = { title: "Eintrag anlegen — advoc8.me" }

/** `?client=` and `?date=` fill in what is already known. */
export default async function NewTaskPage({ searchParams }: PageProps<"/tasks/new">) {
  const [{ client, date }, { userId, user, workspace }] = await Promise.all([
    searchParams,
    requireWorkspace(),
  ])
  const clientName =
    typeof client === "string" ? await findClientName(getDb(), workspace.id, client) : null
  return (
    <WorkspaceShell
      user={user}
      workspace={workspace}
      title="Fristen und Aufgaben"
      activeHref="/tasks"
    >
      <NewTask
        defaults={{
          clientId: clientName !== null && typeof client === "string" ? client : "",
          dueOn: z.iso.date().safeParse(date).data ?? "",
          assigneeUserId: userId,
        }}
        clientName={clientName ?? ""}
      />
    </WorkspaceShell>
  )
}
