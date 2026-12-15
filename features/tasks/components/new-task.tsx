"use client"

import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { TextLink } from "@/components/text-link"
import { TaskForm } from "@/features/tasks/components/task-form"
import { useCreateTask } from "@/features/tasks/hooks/use-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"
import { emptyTask, taskInputSchema, type TaskInput } from "@/features/tasks/types/task"

export function NewTask({
  defaults,
  clientName,
}: {
  defaults: Pick<TaskInput, "kind" | "clientId" | "caseId" | "dueOn" | "assigneeUserId">
  clientName: string
}) {
  const router = useRouter()
  const create = useCreateTask()
  return (
    <>
      <PageHeading
        title="Eintrag anlegen"
        description={<TextLink href="/tasks">Zurück zu Fristen und Aufgaben</TextLink>}
      />
      <div className="mt-7">
        <TaskForm
          isNew
          defaultValues={{ ...emptyTask, ...defaults }}
          clientName={clientName}
          submitLabel="Eintrag anlegen"
          message={
            create.error ? <FormMessage>{getTaskErrorMessage(create.error)}</FormMessage> : null
          }
          onSubmit={async (values) => {
            try {
              const { id } = await create.mutateAsync(taskInputSchema.parse(values))
              router.push(`/tasks/${id}`)
            } catch {
              // Shown through `create.error`.
            }
          }}
        />
      </div>
    </>
  )
}
