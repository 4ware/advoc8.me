"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { useAddNote, useDeleteNote } from "@/features/cases/hooks/use-cases"
import { getCaseErrorMessage } from "@/features/cases/lib/case-error"
import { noteInputSchema, type CaseDetail, type CaseNote } from "@/features/cases/types/case"
import { useAppForm } from "@/hooks/use-app-form"
import { formatDateTime } from "@/lib/format-date"

function NoteForm({ caseId }: { caseId: string }) {
  const add = useAddNote(caseId)
  const form = useAppForm({
    defaultValues: { content: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: noteInputSchema },
    onSubmit: async ({ value, formApi }) => {
      try {
        await add.mutateAsync(noteInputSchema.parse(value))
      } catch {
        return // Shown through `add.error`.
      }
      formApi.reset()
    },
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
      <form.AppField name="content">
        {(field) => (
          <field.TextareaField label="Neue Notiz (nur für die Kanzlei)" className="min-h-24" />
        )}
      </form.AppField>
      {add.error ? <FormMessage>{getCaseErrorMessage(add.error)}</FormMessage> : null}
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-4">Notiz speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

function NoteRow({ caseId, note }: { caseId: string; note: CaseNote }) {
  const [isDeleting, setIsDeleting] = React.useState(false)
  const remove = useDeleteNote(caseId)
  return (
    <li className="border-t px-5 py-4 text-sm">
      <p className="text-xs text-muted-foreground">
        {formatDateTime(note.createdAt)} · {note.authorName}
      </p>
      <p className="mt-1.5 break-words whitespace-pre-line">{note.content}</p>
      {note.canDelete ? (
        <Button
          variant="ghost"
          size="sm"
          className="mt-1 -ml-2.5"
          aria-label={`Notiz vom ${formatDateTime(note.createdAt)} löschen`}
          onClick={() => setIsDeleting(true)}
        >
          Löschen
        </Button>
      ) : null}
      <ConfirmDialog
        title="Notiz löschen?"
        description="Die Notiz verschwindet endgültig. Im Verlauf steht nur, dass es sie gab."
        confirmLabel="Löschen"
        error={remove.error ? getCaseErrorMessage(remove.error) : undefined}
        isPending={remove.isPending}
        open={isDeleting}
        onOpenChange={setIsDeleting}
        onConfirm={() => remove.mutate(note.id)}
      />
    </li>
  )
}

export function CaseNotes({ item }: { item: CaseDetail }) {
  return (
    <Panel title="Aktennotizen">
      <NoteForm caseId={item.id} />
      {item.notes.length ? (
        <ul aria-label="Aktennotizen">
          {item.notes.map((note) => (
            <NoteRow key={note.id} caseId={item.id} note={note} />
          ))}
        </ul>
      ) : (
        <div className="border-t">
          <PanelEmpty>Noch keine Notizen.</PanelEmpty>
        </div>
      )}
    </Panel>
  )
}
