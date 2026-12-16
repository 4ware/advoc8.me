import type { Metadata } from "next"
import { z } from "zod"
import { findOpenSuggestion } from "@/features/ai/lib/ai-service"
import { toTaskDefaults } from "@/features/ai/lib/suggestion"
import { findContext } from "@/features/cases/lib/find-context"
import { getToday } from "@/features/clients/lib/retention"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"
import { NewTask } from "@/features/tasks/components/new-task"
import { taskKinds } from "@/features/tasks/types/task"
import { getDb } from "@/lib/db"

export const metadata: Metadata = { title: "Eintrag anlegen — advoc8.me" }

/**
 * `?client=`, `?case=`, `?kind=` and `?date=` fill in what is already known,
 * `?suggestion=` takes everything from a suggested deadline.
 */
export default async function NewTaskPage({ searchParams }: PageProps<"/tasks/new">) {
  const [params, { userId, user, workspace }] = await Promise.all([
    searchParams,
    requireWorkspace(),
  ])
  const suggestion =
    typeof params.suggestion === "string"
      ? await findOpenSuggestion(getDb(), workspace.id, params.suggestion)
      : null
  const { clientId, clientName, caseId } = await findContext(
    getDb(),
    workspace.id,
    suggestion ? { client: suggestion.clientId, case: suggestion.caseId } : params
  )
  return (
    <WorkspaceShell
      user={user}
      workspace={workspace}
      title="Fristen und Aufgaben"
      activeHref="/tasks"
    >
      {params.suggestion && !suggestion ? (
        <p role="status" className="mb-5 text-sm text-muted-foreground">
          Über diesen Vorschlag wurde schon entschieden, oder es gibt ihn nicht mehr. Dies ist ein
          leerer Eintrag.
        </p>
      ) : null}
      <NewTask
        defaults={{
          kind: taskKinds.find((kind) => kind === params.kind) ?? "task",
          clientId,
          caseId,
          dueOn: z.iso.date().safeParse(params.date).data ?? "",
          assigneeUserId: userId,
          ...(suggestion ? toTaskDefaults(suggestion, getToday()) : {}),
        }}
        suggestion={suggestion}
        clientName={clientName}
      />
    </WorkspaceShell>
  )
}
