"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { useCloseTask } from "@/features/tasks/hooks/use-tasks"
import { getTaskErrorMessage } from "@/features/tasks/lib/task-error"
import { closeTaskSchema, type CloseTaskValues, type Task } from "@/features/tasks/types/task"
import { useAppForm } from "@/hooks/use-app-form"

/** Completes or cancels an item; for deadlines with a note for the log. */
export function CloseTaskForm({ task }: { task: Task }) {
  const close = useCloseTask(task.id)
  const isDeadline = task.kind === "deadline"
  const defaultValues: CloseTaskValues = { status: "done", note: "" }
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: closeTaskSchema.refine(({ note }) => !isDeadline || note, {
        path: ["note"],
        error: "Bitte halten Sie für das Protokoll fest, wie oder warum.",
      }),
    },
    onSubmit: ({ value }) =>
      close.mutateAsync(closeTaskSchema.parse(value)).then(
        () => {},
        () => {} // Shown through `close.error`.
      ),
  })
  return (
    <form
      noValidate
      className="flex flex-col gap-4 p-5"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      {close.error ? <FormMessage>{getTaskErrorMessage(close.error)}</FormMessage> : null}
      <form.AppField name="status">
        {(field) => (
          <field.SelectField
            label="Ergebnis"
            options={[
              { value: "done", label: "Erledigt" },
              { value: "cancelled", label: "Streichen, weil hinfällig" },
            ]}
          />
        )}
      </form.AppField>
      <form.AppField name="note">
        {(field) => (
          <field.TextareaField
            label={isDeadline ? "Vermerk" : "Vermerk (optional)"}
            placeholder="z. B. Schriftsatz per beA eingereicht, Eingangsbestätigung liegt vor"
            rows={2}
          />
        )}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-4">Abschließen</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
