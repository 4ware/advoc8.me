"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { ConflictMatches } from "@/features/clients/components/conflict-matches"
import { ConflictStatusBadge } from "@/features/clients/components/status-badges"
import {
  useAddOpponent,
  useDecideConflict,
  useDeleteOpponent,
  useRunConflictCheck,
} from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import {
  conflictDecisionSchema,
  opponentInputSchema,
  type ClientDetail,
  type ConflictCheck,
  type ConflictDecision,
} from "@/features/clients/types/client"
import { useAppForm } from "@/hooks/use-app-form"
import { formatDateTime } from "@/lib/format-date"

function OpponentForm({ clientId }: { clientId: string }) {
  const add = useAddOpponent(clientId)
  const form = useAppForm({
    defaultValues: { name: "", note: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: opponentInputSchema },
    onSubmit: async ({ value, formApi }) => {
      try {
        await add.mutateAsync(opponentInputSchema.parse(value))
      } catch {
        return // Shown through `add.error`.
      }
      formApi.reset()
    },
  })

  return (
    <form
      noValidate
      className="grid items-start gap-4 border-t p-5 sm:grid-cols-[1fr_1fr_auto]"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.AppField name="name">
        {(field) => <field.TextField label="Name der Gegenseite" autoComplete="off" />}
      </form.AppField>
      <form.AppField name="note">
        {(field) => <field.TextField label="Sache (optional)" autoComplete="off" />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton className="w-auto px-4 sm:mt-[26px]">
          Hinzufügen und prüfen
        </form.SubmitButton>
      </form.AppForm>
      {add.error ? (
        <div className="sm:col-span-3">
          <FormMessage>{getClientErrorMessage(add.error)}</FormMessage>
        </div>
      ) : null}
    </form>
  )
}

function Opponents({ client }: { client: ClientDetail }) {
  const remove = useDeleteOpponent(client.id)
  return (
    <Panel title="Gegenseite">
      {client.opponents.length ? (
        <ul>
          {client.opponents.map(({ id, name, note }) => (
            <li
              key={id}
              className="flex items-center gap-4 border-t px-5 py-3 text-sm first:border-t-0"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium break-words">{name}</p>
                {note ? <p className="text-muted-foreground">{note}</p> : null}
              </div>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`${name} entfernen`}
                disabled={remove.isPending}
                onClick={() => remove.mutate(id)}
              >
                Entfernen
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <PanelEmpty>Noch keine Gegenseite erfasst.</PanelEmpty>
      )}
      {remove.error ? (
        <div className="px-5 pb-4">
          <FormMessage>{getClientErrorMessage(remove.error)}</FormMessage>
        </div>
      ) : null}
      <OpponentForm clientId={client.id} />
    </Panel>
  )
}

function DecisionForm({ clientId }: { clientId: string }) {
  const decide = useDecideConflict(clientId)
  const defaultValues: ConflictDecision = { result: "clear", note: "" }
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: conflictDecisionSchema },
    onSubmit: ({ value }) =>
      decide.mutateAsync(conflictDecisionSchema.parse(value)).then(
        () => {},
        () => {} // Shown through `decide.error`.
      ),
  })

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      {decide.error ? <FormMessage>{getClientErrorMessage(decide.error)}</FormMessage> : null}
      <form.AppField name="result">
        {(field) => (
          <field.SelectField
            label="Ergebnis"
            options={[
              { value: "clear", label: "Kein Interessenkonflikt" },
              { value: "conflict", label: "Interessenkonflikt besteht" },
            ]}
          />
        )}
      </form.AppField>
      <form.AppField name="note">
        {(field) => <field.TextareaField label="Begründung" rows={3} />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-4">
          Entscheidung speichern
        </form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

function CheckResult({ clientId, check }: { clientId: string; check: ConflictCheck }) {
  const [deciding, setDeciding] = React.useState(false)
  return (
    <div className="flex flex-col gap-4 p-5 text-sm">
      <p className="flex flex-wrap items-center gap-2">
        <ConflictStatusBadge status={check.status} />
        <span className="text-muted-foreground">
          Geprüft am {formatDateTime(check.checkedAt)} von {check.checkedBy}
        </span>
      </p>
      <p className="break-words">Geprüfte Namen: {check.searchedNames.join(", ")}</p>
      {check.matches.length ? (
        <ConflictMatches matches={check.matches} />
      ) : (
        <p className="text-muted-foreground">Keine Treffer in Ihrer Kanzlei.</p>
      )}
      {check.decidedAt ? (
        <div className="rounded-md bg-muted/50 px-4 py-3">
          <p className="text-muted-foreground">
            Entschieden am {formatDateTime(check.decidedAt)} von {check.decidedBy}
          </p>
          <p className="mt-1 break-words whitespace-pre-line">{check.note}</p>
        </div>
      ) : null}
      {check.status === "review" || deciding ? (
        // A new form for each state, so a saved decision starts over.
        <DecisionForm key={check.decidedAt} clientId={clientId} />
      ) : (
        <Button variant="outline" className="self-start" onClick={() => setDeciding(true)}>
          Entscheidung ändern
        </Button>
      )}
    </div>
  )
}

export function ClientConflicts({ client }: { client: ClientDetail }) {
  const run = useRunConflictCheck(client.id)
  const check = client.conflictCheck
  return (
    <div className="flex flex-col gap-5">
      <Opponents client={client} />
      <Panel
        title="Interessenkonfliktprüfung"
        action={
          <Button
            variant="outline"
            size="sm"
            disabled={run.isPending}
            onClick={() => run.mutate(undefined)}
          >
            Erneut prüfen
          </Button>
        }
      >
        {run.error ? (
          <div className="px-5 pt-4">
            <FormMessage>{getClientErrorMessage(run.error)}</FormMessage>
          </div>
        ) : null}
        {check ? <CheckResult key={check.id + check.status} clientId={client.id} check={check} /> : null}
      </Panel>
    </div>
  )
}
