"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { SearchCheckIcon } from "lucide-react"
import { z } from "zod"
import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ConflictMatches } from "@/features/clients/components/conflict-matches"
import { useConflictSearch } from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { splitNames } from "@/features/clients/lib/options"
import { useAppForm } from "@/hooks/use-app-form"

const formSchema = z
  .object({ clientName: z.string(), opponents: z.string() })
  .refine(({ clientName, opponents }) => clientName.trim() || opponents.trim(), {
    path: ["clientName"],
    error: "Bitte geben Sie mindestens einen Namen ein.",
  })

function ConflictSearchForm() {
  const search = useConflictSearch()
  const form = useAppForm({
    defaultValues: { clientName: "", opponents: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: formSchema },
    onSubmit: ({ value }) =>
      search
        .mutateAsync({
          clientName: value.clientName.trim(),
          opponents: splitNames(value.opponents),
        })
        .catch(() => {}), // Shown through `search.error`.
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
      <form.AppField name="clientName">
        {(field) => <field.TextField label="Name des Mandanten" autoComplete="off" />}
      </form.AppField>
      <form.AppField name="opponents">
        {(field) => <field.TextareaField label="Gegenseite (ein Name pro Zeile)" rows={3} />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>Prüfen</form.SubmitButton>
      </form.AppForm>
      {search.error ? <FormMessage>{getClientErrorMessage(search.error)}</FormMessage> : null}
      {search.data?.length ? <ConflictMatches matches={search.data} /> : null}
      {search.data?.length === 0 ? (
        <FormMessage tone="success">Keine Treffer in Ihrer Kanzlei.</FormMessage>
      ) : null}
    </form>
  )
}

/** A quick check, e.g. during the first phone call. Nothing is saved. */
export function ConflictSearchDialog() {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <Button variant="outline" className="h-10 px-4" onClick={() => setOpen(true)}>
        <SearchCheckIcon />
        Konflikt prüfen
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Interessenkonflikt prüfen</DialogTitle>
            <DialogDescription>
              Vergleicht die Namen mit allen Mandanten, Kontakten und Gegenseiten Ihrer
              Kanzlei. Die Eingaben werden nicht gespeichert.
            </DialogDescription>
          </DialogHeader>
          <ConflictSearchForm />
        </DialogContent>
      </Dialog>
    </>
  )
}
