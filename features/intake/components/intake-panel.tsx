"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import type { ClientDetail } from "@/features/clients/types/client"
import { IntakeAnswers } from "@/features/intake/components/intake-answers"
import {
  useAcceptIntake,
  useIntakes,
  useRequestIntake,
  useReturnIntake,
  useWithdrawIntake,
} from "@/features/intake/hooks/use-intake"
import {
  intakeNoteSchema,
  intakeReturnSchema,
  intakeStatusLabels,
  type Intake,
  type IntakeNoteValues,
} from "@/features/intake/types/intake"
import { useAppForm } from "@/hooks/use-app-form"
import { formatDate, formatDateTime } from "@/lib/format-date"

function NoteForm({
  label,
  submitLabel,
  schema,
  error,
  onSubmit,
}: {
  label: string
  submitLabel: string
  schema: typeof intakeNoteSchema | typeof intakeReturnSchema
  error: unknown
  onSubmit: (values: IntakeNoteValues) => Promise<unknown>
}) {
  const form = useAppForm({
    defaultValues: { note: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmit: ({ value }) =>
      onSubmit(schema.parse(value)).then(
        () => {},
        () => {} // Shown through `error`.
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
      {error ? <FormMessage>{getClientErrorMessage(error)}</FormMessage> : null}
      <form.AppField name="note">
        {(field) => <field.TextareaField label={label} rows={3} />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-4">{submitLabel}</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

function RequestForm({ client }: { client: ClientDetail }) {
  const request = useRequestIntake(client.id)
  if (client.status === "ended") {
    return <PanelEmpty>Das Mandat ist beendet.</PanelEmpty>
  }
  if (!client.portalAccess.length) {
    return (
      <PanelEmpty>
        Laden Sie den Mandanten zuerst zum Portal ein. Dann kann er Kontaktdaten, Anliegen,
        Gegenseite und bekannte Fristen selbst eintragen.
      </PanelEmpty>
    )
  }
  return (
    <div className="flex flex-col gap-4 p-5">
      <p className="text-sm text-muted-foreground">
        Der Mandant trägt Kontaktdaten, Anliegen, Gegenseite und bekannte Fristen im Portal ein.
        Bekannte Stammdaten sind für ihn schon ausgefüllt.
      </p>
      <NoteForm
        label="Hinweis für den Mandanten (freiwillig)"
        submitLabel="Mandatsaufnahme anfordern"
        schema={intakeNoteSchema}
        error={request.error}
        onSubmit={request.mutateAsync}
      />
    </div>
  )
}

function Waiting({ clientId, intake }: { clientId: string; intake: Intake }) {
  const withdraw = useWithdrawIntake(clientId)
  const [withdrawing, setWithdrawing] = React.useState(false)
  return (
    <div className="flex flex-col items-start gap-3 p-5 text-sm">
      <p>
        Angefordert am {formatDate(intake.createdAt)} von {intake.requestedBy}. Sobald der Mandant
        die Angaben sendet, erhalten Sie eine E-Mail.
      </p>
      {intake.note ? (
        <p className="break-words whitespace-pre-line text-muted-foreground">
          Ihr Hinweis: {intake.note}
        </p>
      ) : null}
      <Button variant="outline" size="sm" onClick={() => setWithdrawing(true)}>
        Anforderung zurückziehen
      </Button>
      <ConfirmDialog
        title="Anforderung zurückziehen?"
        description="Der Mandant kann die Angaben dann nicht mehr senden. Schon Eingetragenes geht verloren."
        confirmLabel="Zurückziehen"
        error={withdraw.error ? getClientErrorMessage(withdraw.error) : undefined}
        isPending={withdraw.isPending}
        open={withdrawing}
        onOpenChange={setWithdrawing}
        onConfirm={() => withdraw.mutate(undefined)}
      />
    </div>
  )
}

function Review({
  clientId,
  intake,
  data,
  accept,
}: {
  clientId: string
  intake: Intake
  data: NonNullable<Intake["data"]>
  accept: ReturnType<typeof useAcceptIntake>
}) {
  const id = React.useId()
  const giveBack = useReturnIntake(clientId)
  const [withCase, setWithCase] = React.useState(true)
  const [returning, setReturning] = React.useState(false)
  return (
    <>
      <div className="border-b px-5 py-4 text-sm">
        <p>
          Gesendet am {formatDateTime(intake.submittedAt ?? intake.createdAt)} von{" "}
          {intake.submittedBy}.
        </p>
        {data.deadlines ? (
          <p className="mt-2 font-medium">
            Der Mandant nennt Fristen oder Termine. Bitte prüfen Sie sie und tragen Sie sie selbst
            ein: <TextLink href={`/tasks/new?client=${clientId}&kind=deadline`}>Frist anlegen</TextLink>
          </p>
        ) : null}
      </div>
      <IntakeAnswers data={data} />
      <div className="flex flex-col gap-4 border-t p-5">
        <div className="flex items-start gap-3 text-sm">
          <Checkbox
            id={`${id}-case`}
            className="mt-0.5"
            checked={withCase}
            onCheckedChange={(checked) => setWithCase(checked === true)}
          />
          <label htmlFor={`${id}-case`}>
            <span className="font-medium">Akte „{data.subject}“ anlegen</span>
            <span className="mt-0.5 block text-muted-foreground">
              Mit Schilderung, Rechtsgebiet und Gegenseite
            </span>
          </label>
        </div>
        <p className="text-sm text-muted-foreground">
          Die Kontaktdaten ersetzen die bisherigen Stammdaten. Neue Namen prüfen wir auf
          Interessenkonflikte. Das Mandat nehmen Sie danach selbst an.
        </p>
        {accept.error ? <FormMessage>{getClientErrorMessage(accept.error)}</FormMessage> : null}
        <div className="flex flex-wrap gap-2">
          <Button
            className="h-10 px-4"
            disabled={accept.isPending}
            onClick={() => accept.mutate({ withCase })}
          >
            Angaben übernehmen
          </Button>
          <Button variant="outline" className="h-10 px-4" onClick={() => setReturning(true)}>
            Zurückgeben
          </Button>
        </div>
      </div>
      <FormDialog
        title="Angaben zurückgeben"
        description="Der Mandant kann seine Angaben ändern und noch einmal senden."
        open={returning}
        onOpenChange={setReturning}
      >
        <NoteForm
          label="Was fehlt noch?"
          submitLabel="Zurückgeben"
          schema={intakeReturnSchema}
          error={giveBack.error}
          onSubmit={giveBack.mutateAsync}
        />
      </FormDialog>
    </>
  )
}

/** Earlier intakes stay as proof of what the client has said. */
function Earlier({ intakes }: { intakes: Intake[] }) {
  return intakes.map((intake) => (
    <details key={intake.id} className="border-t text-sm">
      <summary className="cursor-pointer px-5 py-3.5">
        Übernommen am {formatDate(intake.acceptedAt ?? intake.createdAt)} von {intake.acceptedBy}
      </summary>
      {intake.data ? <IntakeAnswers data={intake.data} /> : null}
    </details>
  ))
}

/** The digital intake of one client, from the request to taking it over. */
export function IntakePanel({ client }: { client: ClientDetail }) {
  const { data, error } = useIntakes(client.id)
  // Kept here: the review is gone as soon as the answers are taken over.
  const accept = useAcceptIntake(client.id)
  const current = data?.find(({ status }) => status !== "accepted")

  return (
    <Panel
      title="Digitale Mandatsaufnahme"
      action={
        current ? (
          <Badge variant={current.status === "submitted" ? "default" : "outline"}>
            {intakeStatusLabels[current.status]}
          </Badge>
        ) : null
      }
    >
      {error ? (
        <div className="p-5">
          <FormMessage>{getClientErrorMessage(error)}</FormMessage>
        </div>
      ) : !data ? (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      ) : (
        <>
          {accept.data && !current ? (
            <div className="px-5 pt-5">
              <FormMessage tone="success">
                Die Angaben sind übernommen.{" "}
                {accept.data.caseId ? (
                  <TextLink href={`/cases/${accept.data.caseId}`}>Akte öffnen</TextLink>
                ) : null}
              </FormMessage>
            </div>
          ) : null}
          {current?.status === "submitted" && current.data ? (
            <Review
              clientId={client.id}
              intake={current}
              data={current.data}
              accept={accept}
            />
          ) : current ? (
            <Waiting clientId={client.id} intake={current} />
          ) : (
            <RequestForm client={client} />
          )}
          <Earlier intakes={data.filter(({ status }) => status === "accepted")} />
        </>
      )}
    </Panel>
  )
}
