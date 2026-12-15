"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { PlusIcon } from "lucide-react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { useDeleteContact, useSaveContact } from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { contactRoleOptions } from "@/features/clients/lib/options"
import {
  contactInputSchema,
  contactRoleLabels,
  type ClientDetail,
  type Contact,
  type ContactInput,
} from "@/features/clients/types/client"
import { useAppForm } from "@/hooks/use-app-form"

const emptyContact: ContactInput = {
  name: "",
  role: "contact",
  email: "",
  phone: "",
  notes: "",
}

function ContactForm({
  clientId,
  contact,
  onDone,
}: {
  clientId: string
  contact?: Contact
  onDone: () => void
}) {
  const save = useSaveContact(clientId, contact?.id)
  const form = useAppForm({
    defaultValues: contact ? contactInputSchema.parse(contact) : emptyContact,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: contactInputSchema },
    onSubmit: async ({ value }) => {
      try {
        await save.mutateAsync(contactInputSchema.parse(value))
      } catch {
        return // Shown through `save.error`.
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
      {save.error ? <FormMessage>{getClientErrorMessage(save.error)}</FormMessage> : null}
      <form.AppField name="name">{(field) => <field.TextField label="Name" />}</form.AppField>
      <form.AppField name="role">
        {(field) => <field.SelectField label="Rolle" options={contactRoleOptions} />}
      </form.AppField>
      <form.AppField name="email">
        {(field) => <field.TextField label="E-Mail-Adresse" type="email" />}
      </form.AppField>
      <form.AppField name="phone">
        {(field) => <field.TextField label="Telefon" type="tel" />}
      </form.AppField>
      <form.AppField name="notes">
        {(field) => <field.TextareaField label="Notizen" rows={2} />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>Speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

function ContactRow({ clientId, contact }: { clientId: string; contact: Contact }) {
  const [dialog, setDialog] = React.useState<"edit" | "delete" | null>(null)
  const remove = useDeleteContact(clientId)
  const closeDialog = () => setDialog(null)

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-5 py-3.5 text-sm first:border-t-0">
      <div className="min-w-0 flex-1 basis-56">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {contact.name}
          <Badge variant="outline">{contactRoleLabels[contact.role]}</Badge>
        </p>
        <p className="text-muted-foreground">
          {[contact.email, contact.phone].filter(Boolean).join(" · ")}
        </p>
        {contact.notes ? (
          <p className="mt-1 whitespace-pre-line">{contact.notes}</p>
        ) : null}
      </div>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${contact.name} bearbeiten`}
        onClick={() => setDialog("edit")}
      >
        Bearbeiten
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${contact.name} löschen`}
        onClick={() => setDialog("delete")}
      >
        Löschen
      </Button>
      <FormDialog
        title={`${contact.name} bearbeiten`}
        description="Die Änderungen gelten für alle in Ihrer Kanzlei."
        open={dialog === "edit"}
        onOpenChange={closeDialog}
      >
        <ContactForm clientId={clientId} contact={contact} onDone={closeDialog} />
      </FormDialog>
      <ConfirmDialog
        title={`${contact.name} löschen?`}
        description="Einträge in der Kommunikationshistorie bleiben ohne diesen Kontakt erhalten."
        confirmLabel="Löschen"
        error={remove.error ? getClientErrorMessage(remove.error) : undefined}
        isPending={remove.isPending}
        open={dialog === "delete"}
        onOpenChange={closeDialog}
        onConfirm={() => remove.mutate(contact.id)}
      />
    </li>
  )
}

export function ClientContacts({ client }: { client: ClientDetail }) {
  const [adding, setAdding] = React.useState(false)
  return (
    <Panel
      title="Ansprechpartner und Kontakte"
      action={
        <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
          <PlusIcon />
          Kontakt hinzufügen
        </Button>
      }
    >
      {client.contacts.length ? (
        <ul>
          {client.contacts.map((contact) => (
            <ContactRow key={contact.id} clientId={client.id} contact={contact} />
          ))}
        </ul>
      ) : (
        <PanelEmpty>Noch keine Kontakte.</PanelEmpty>
      )}
      <FormDialog
        title="Kontakt hinzufügen"
        description="Zum Beispiel Geschäftsführung, Buchhaltung oder Angehörige."
        open={adding}
        onOpenChange={setAdding}
      >
        <ContactForm clientId={client.id} onDone={() => setAdding(false)} />
      </FormDialog>
    </Panel>
  )
}
