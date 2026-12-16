"use client"

import type * as React from "react"
import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { TextLink } from "@/components/text-link"
import { useAcceptSuggestion } from "@/features/ai/hooks/use-ai"
import { getAiErrorMessage } from "@/features/ai/lib/ai-error"
import type { Suggestion } from "@/features/ai/types/ai"
import { TaskForm } from "@/features/tasks/components/task-form"
import { useCreateTask } from "@/features/tasks/hooks/use-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"
import { emptyTask, taskInputSchema, type TaskInput } from "@/features/tasks/types/task"

type Defaults = Partial<TaskInput> &
  Pick<TaskInput, "kind" | "clientId" | "caseId" | "dueOn" | "assigneeUserId">

type Props = { defaults: Defaults; clientName: string }

export function NewTask({ suggestion = null, ...props }: Props & { suggestion?: Suggestion | null }) {
  return suggestion ? (
    <TaskFromSuggestion suggestion={suggestion} {...props} />
  ) : (
    <EmptyTask {...props} />
  )
}

function EmptyTask(props: Props) {
  const create = useCreateTask()
  const error = create.error ? getTaskErrorMessage(create.error) : null
  return <NewTaskPage {...props} create={create.mutateAsync} error={error} />
}

/** Nothing is entered until someone has checked and saved the form. */
function TaskFromSuggestion({ suggestion, ...props }: Props & { suggestion: Suggestion }) {
  const accept = useAcceptSuggestion(suggestion.id)
  const { amount, unit, eventOn, isQuoteFound } = suggestion
  return (
    <NewTaskPage
      {...props}
      create={accept.mutateAsync}
      error={accept.error ? getAiErrorMessage(accept.error) : null}
      period={amount && unit ? { amount, unit, eventOn, state: "" } : null}
      hint={
        <div className="mb-5 flex flex-col gap-2 rounded-md bg-wash px-4 py-3 text-sm text-heading">
          <p>
            Vorschlag der KI aus dem Dokument{" "}
            <TextLink href={`/documents/${suggestion.documentId}`}>
              {suggestion.documentTitle}
            </TextLink>
            . Bitte prüfen Sie Beginn, Dauer und Feiertage am Original, bevor Sie ihn eintragen.
          </p>
          {suggestion.quote ? (
            <blockquote className="border-l-2 pl-3 break-words">„{suggestion.quote}“</blockquote>
          ) : null}
          {isQuoteFound ? null : (
            <p className="text-destructive">Diese Stelle steht so nicht im Text des Dokuments.</p>
          )}
        </div>
      }
    />
  )
}

function NewTaskPage({
  defaults,
  clientName,
  create,
  error,
  period = null,
  hint = null,
}: Props & {
  create: (values: TaskInput) => Promise<{ id: string }>
  error: string | null
  period?: React.ComponentProps<typeof TaskForm>["period"]
  hint?: React.ReactNode
}) {
  const router = useRouter()
  return (
    <>
      <PageHeading
        title="Eintrag anlegen"
        description={<TextLink href="/tasks">Zurück zu Fristen und Aufgaben</TextLink>}
      />
      <div className="mt-7">
        {hint}
        <TaskForm
          isNew
          period={period}
          defaultValues={{ ...emptyTask, ...defaults }}
          clientName={clientName}
          submitLabel="Eintrag anlegen"
          message={error ? <FormMessage>{error}</FormMessage> : null}
          onSubmit={async (values) => {
            try {
              const { id } = await create(taskInputSchema.parse(values))
              router.push(`/tasks/${id}`)
            } catch {
              // Shown through `error`.
            }
          }}
        />
      </div>
    </>
  )
}
