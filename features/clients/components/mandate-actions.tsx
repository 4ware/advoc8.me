"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { z } from "zod"
import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { useChangeStatus } from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { getToday } from "@/features/clients/lib/retention"
import type { ClientDetail } from "@/features/clients/types/client"
import { useAppForm } from "@/hooks/use-app-form"

const endSchema = z.object({
  endedOn: z.iso.date({ error: "Bitte geben Sie ein gültiges Datum ein." }),
})

function EndMandateForm({ clientId, onDone }: { clientId: string; onDone: () => void }) {
  const change = useChangeStatus(clientId)
  const form = useAppForm({
    defaultValues: { endedOn: getToday() },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: endSchema },
    onSubmit: async ({ value }) => {
      try {
        await change.mutateAsync({ status: "ended", endedOn: value.endedOn })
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
      {change.error ? <FormMessage>{getClientErrorMessage(change.error)}</FormMessage> : null}
      <form.AppField name="endedOn">
        {(field) => <field.TextField label="Beendet am" type="date" max={getToday()} />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>Mandat beenden</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

/** Accepts, ends or resumes the mandate, depending on where it stands. */
export function MandateActions({ client }: { client: ClientDetail }) {
  const [ending, setEnding] = React.useState(false)
  const change = useChangeStatus(client.id)

  if (client.status === "active") {
    return (
      <>
        <Button variant="outline" className="h-10 px-4" onClick={() => setEnding(true)}>
          Mandat beenden
        </Button>
        <FormDialog
          title="Mandat beenden"
          description="Ab dem Jahresende läuft die Aufbewahrungsfrist von sechs Jahren."
          open={ending}
          onOpenChange={setEnding}
        >
          <EndMandateForm clientId={client.id} onDone={() => setEnding(false)} />
        </FormDialog>
      </>
    )
  }
  return (
    <div className="flex flex-col items-end gap-2">
      <Button
        className="h-10 px-4"
        disabled={change.isPending}
        onClick={() => change.mutate({ status: "active" })}
      >
        {client.status === "prospect" ? "Mandat annehmen" : "Mandat wieder aufnehmen"}
      </Button>
      {change.error ? <FormMessage>{getClientErrorMessage(change.error)}</FormMessage> : null}
    </div>
  )
}
