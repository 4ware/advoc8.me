"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { PlusIcon } from "lucide-react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useDeleteParty, useSaveParty } from "@/features/cases/hooks/use-cases"
import { getCaseErrorMessage } from "@/features/cases/lib/case-error"
import {
  emptyParty,
  partyInputSchema,
  partyRoleLabels,
  partyRoles,
  type CaseDetail,
  type Party,
} from "@/features/cases/types/case"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { useAppForm } from "@/hooks/use-app-form"

const roleOptions = partyRoles.map((value) => ({ value, label: partyRoleLabels[value] }))

function PartyForm({
  caseId,
  party,
  onDone,
}: {
  caseId: string
  party?: Party
  onDone: () => void
}) {
  const save = useSaveParty(caseId, party?.id)
  const form = useAppForm({
    defaultValues: party ? partyInputSchema.parse(party) : emptyParty,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: partyInputSchema },
    onSubmit: async ({ value }) => {
      try {
        await save.mutateAsync(partyInputSchema.parse(value))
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
      {save.error ? <FormMessage>{getCaseErrorMessage(save.error)}</FormMessage> : null}
      <form.AppField name="role">
        {(field) => <field.SelectField label="Rolle" options={roleOptions} />}
      </form.AppField>
      <form.AppField name="name">
        {(field) => <field.TextField label="Name" autoComplete="off" />}
      </form.AppField>
      <form.AppField name="reference">
        {(field) => <field.TextField label="Deren Aktenzeichen" autoComplete="off" />}
      </form.AppField>
      <form.AppField name="email">
        {(field) => <field.TextField label="E-Mail-Adresse" type="email" autoComplete="off" />}
      </form.AppField>
      <form.AppField name="phone">
        {(field) => <field.TextField label="Telefon" type="tel" autoComplete="off" />}
      </form.AppField>
      <form.AppField name="address">
        {(field) => <field.TextareaField label="Anschrift" />}
      </form.AppField>
      <form.AppField name="notes">
        {(field) => <field.TextareaField label="Notizen" />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>Speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

function PartyRow({ caseId, party }: { caseId: string; party: Party }) {
  const [dialog, setDialog] = React.useState<"edit" | "delete" | null>(null)
  const remove = useDeleteParty(caseId)
  const closeDialog = () => setDialog(null)
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-5 py-3.5 text-sm first:border-t-0">
      <div className="min-w-0 flex-1 basis-56 break-words">
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {party.name}
          <Badge variant={party.role === "opponent" ? "secondary" : "outline"}>
            {partyRoleLabels[party.role]}
          </Badge>
        </p>
        <p className="text-muted-foreground">
          {[party.reference && `Az. ${party.reference}`, party.email, party.phone]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {party.address ? (
          <p className="whitespace-pre-line text-muted-foreground">{party.address}</p>
        ) : null}
        {party.notes ? <p className="mt-1 whitespace-pre-line">{party.notes}</p> : null}
      </div>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${party.name} bearbeiten`}
        onClick={() => setDialog("edit")}
      >
        Bearbeiten
      </Button>
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${party.name} entfernen`}
        onClick={() => setDialog("delete")}
      >
        Entfernen
      </Button>
      <FormDialog
        title={`${party.name} bearbeiten`}
        description="Ein neuer Name auf der Gegenseite wird auf Interessenkonflikte geprüft."
        open={dialog === "edit"}
        onOpenChange={closeDialog}
      >
        <PartyForm caseId={caseId} party={party} onDone={closeDialog} />
      </FormDialog>
      <ConfirmDialog
        title={`${party.name} entfernen?`}
        description="Die Kontaktdaten werden gelöscht. Im Verlauf bleibt der Name stehen."
        confirmLabel="Entfernen"
        error={remove.error ? getCaseErrorMessage(remove.error) : undefined}
        isPending={remove.isPending}
        open={dialog === "delete"}
        onOpenChange={closeDialog}
        onConfirm={() => remove.mutate(party.id)}
      />
    </li>
  )
}

export function CaseParties({ item }: { item: CaseDetail }) {
  const [isAdding, setIsAdding] = React.useState(false)
  return (
    <Panel
      title="Beteiligte und Gegenseite"
      action={
        <Button variant="outline" size="sm" onClick={() => setIsAdding(true)}>
          <PlusIcon />
          Beteiligte hinzufügen
        </Button>
      }
    >
      <ul>
        <li className="px-5 py-3.5 text-sm">
          <p className="flex flex-wrap items-center gap-2">
            <TextLink href={`/clients/${item.clientId}`}>{item.clientName}</TextLink>
            <Badge variant="outline">Mandant</Badge>
          </p>
        </li>
        {item.parties.map((party) => (
          <PartyRow key={party.id} caseId={item.id} party={party} />
        ))}
      </ul>
      {item.parties.length ? null : (
        <div className="border-t">
          <PanelEmpty>Noch keine weiteren Beteiligten.</PanelEmpty>
        </div>
      )}
      <FormDialog
        title="Beteiligte hinzufügen"
        description="Die Gegenseite wird sofort auf Interessenkonflikte geprüft."
        open={isAdding}
        onOpenChange={setIsAdding}
      >
        <PartyForm caseId={item.id} onDone={() => setIsAdding(false)} />
      </FormDialog>
    </Panel>
  )
}
