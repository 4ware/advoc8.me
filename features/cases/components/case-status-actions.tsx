"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import { useChangeCaseStatus } from "@/features/cases/hooks/use-cases"
import { getCaseErrorMessage } from "@/features/cases/lib/case-error"
import {
  caseStatusSchema,
  type CaseDetail,
  type CaseStatus,
  type CaseStatusValues,
} from "@/features/cases/types/case"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { useAppForm } from "@/hooks/use-app-form"

const actions: Record<CaseStatus, { label: string; description: string }> = {
  open: {
    label: "Akte fortführen",
    description: "Die Akte erscheint wieder unter den laufenden Akten.",
  },
  dormant: {
    label: "Akte ruhen lassen",
    description: "Zum Beispiel, solange ein Verfahren ausgesetzt ist. Fristen laufen weiter.",
  },
  closed: {
    label: "Akte abschließen",
    description:
      "Das geht erst, wenn keine Fristen, Termine und Aufgaben mehr offen sind. Sie können die Akte später wieder aufnehmen.",
  },
}

function StatusForm({
  caseId,
  status,
  onDone,
}: {
  caseId: string
  status: CaseStatus
  onDone: () => void
}) {
  const change = useChangeCaseStatus(caseId)
  const form = useAppForm({
    defaultValues: { status, note: "" } as CaseStatusValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: caseStatusSchema },
    onSubmit: async ({ value }) => {
      try {
        await change.mutateAsync(caseStatusSchema.parse(value))
      } catch {
        return // Shown through `change.error`.
      }
      onDone()
    },
  })
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      {change.error ? <FormMessage>{getCaseErrorMessage(change.error)}</FormMessage> : null}
      <form.AppField name="note">
        {(field) => <field.TextareaField label="Vermerk für den Verlauf (optional)" />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>{actions[status].label}</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

/** Moves the case to one of the other two states. */
export function CaseStatusActions({ item }: { item: CaseDetail }) {
  const [target, setTarget] = React.useState<CaseStatus>("closed")
  const [isOpen, setIsOpen] = React.useState(false)
  const targets: CaseStatus[] =
    item.status === "open"
      ? ["dormant", "closed"]
      : item.status === "dormant"
        ? ["open", "closed"]
        : ["open"]
  return (
    <>
      {targets.map((status) => (
        <Button
          key={status}
          variant="outline"
          className="h-10 px-4"
          onClick={() => {
            setTarget(status)
            setIsOpen(true)
          }}
        >
          {actions[status].label}
        </Button>
      ))}
      <FormDialog
        title={actions[target].label}
        description={actions[target].description}
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <StatusForm caseId={item.id} status={target} onDone={() => setIsOpen(false)} />
      </FormDialog>
    </>
  )
}
