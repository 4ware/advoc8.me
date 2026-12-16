"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { useCreateTime, useUpdateTime } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import { activities, activityLabels, type TimeEntry } from "@/features/billing/types/billing"
import { timeFormSchema, type TimeFormValues } from "@/features/billing/types/forms"
import { CaseSelect } from "@/features/cases/components/case-select"
import { useCases } from "@/features/cases/hooks/use-cases"
import { getToday } from "@/features/clients/lib/retention"
import { useAppForm } from "@/hooks/use-app-form"
import { formatDuration } from "@/lib/format-duration"
import { toMoneyInput } from "@/lib/money"

/** Finds the case for a new time by file number, title or name. */
function CaseSearch({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const id = React.useId()
  const [search, setSearch] = React.useState("")
  const deferredSearch = React.useDeferredValue(search.trim())
  const { data, isError } = useCases({ search: deferredSearch || undefined })
  const cases = data?.cases ?? []
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field className="gap-2">
        <FieldLabel htmlFor={`${id}-search`}>Akte suchen</FieldLabel>
        <Input
          id={`${id}-search`}
          type="search"
          className="h-10"
          placeholder="Aktenzeichen oder Name"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </Field>
      <Field className="gap-2">
        <FieldLabel htmlFor={`${id}-case`}>Akte</FieldLabel>
        <NativeSelect
          id={`${id}-case`}
          className="w-full"
          value={cases.some((item) => item.id === value) ? value : ""}
          onChange={(event) => onChange(event.target.value)}
        >
          <NativeSelectOption value="">
            {isError ? "Nicht verfügbar" : data ? "Bitte auswählen" : "Wird geladen …"}
          </NativeSelectOption>
          {cases.map(({ id: caseId, reference, title }) => (
            <NativeSelectOption key={caseId} value={caseId}>
              {reference} {title}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
    </div>
  )
}

const toDurationInput = (minutes: number) => formatDuration(minutes).replace(" Std.", "")

function toFormValues(entry?: TimeEntry, timerMinutes?: number): TimeFormValues {
  return {
    performedOn: entry?.performedOn ?? getToday(),
    activity: entry?.activity ?? "drafting",
    description: entry?.description ?? "",
    duration: entry
      ? toDurationInput(entry.minutes)
      : timerMinutes
        ? toDurationInput(timerMinutes)
        : "",
    billable: entry?.billable ?? true,
    hourlyRate: entry ? toMoneyInput(entry.hourlyRate) : "",
  }
}

/**
 * Records time or changes an entry. With only a client, the case is optional and
 * can be chosen later; without either, it asks for a case.
 */
export function TimeForm({
  caseId: fixedCaseId,
  clientId,
  entry,
  timerMinutes,
  onDone,
}: {
  caseId?: string
  clientId?: string
  entry?: TimeEntry
  /** Set when booking the timer of the case. */
  timerMinutes?: number
  onDone: () => void
}) {
  const [caseId, setCaseId] = React.useState(fixedCaseId ?? "")
  const [isCaseMissing, setIsCaseMissing] = React.useState(false)
  const create = useCreateTime()
  const update = useUpdateTime(entry?.id ?? "")
  const error = create.error ?? update.error
  const form = useAppForm({
    defaultValues: toFormValues(entry, timerMinutes),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: timeFormSchema },
    onSubmit: async ({ value }) => {
      const input = timeFormSchema.parse(value)
      if (!caseId && !clientId) {
        setIsCaseMissing(true)
        return
      }
      try {
        await (entry
          ? update.mutateAsync({ ...input, caseId: caseId || undefined })
          : create.mutateAsync({
              ...input,
              ...(caseId ? { caseId } : { clientId }),
              fromTimer: timerMinutes !== undefined,
            }))
      } catch {
        return // Shown through `error`.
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
      {error ? <FormMessage>{getBillingErrorMessage(error)}</FormMessage> : null}
      {fixedCaseId ? null : clientId ? (
        <div className="flex flex-col gap-2">
          <CaseSelect
            clientId={clientId}
            value={caseId}
            onChange={(id) => {
              setCaseId(id)
              // The case may have a rate of its own, so it is looked up again.
              if (entry) form.setFieldValue("hourlyRate", id ? "" : toMoneyInput(entry.hourlyRate))
            }}
          />
          <p className="text-xs text-muted-foreground">
            Abrechnen lässt sich die Zeit erst, wenn sie einer Akte zugeordnet ist. Das geht auch
            später.
          </p>
        </div>
      ) : (
        <CaseSearch
          value={caseId}
          onChange={(id) => {
            setCaseId(id)
            setIsCaseMissing(false)
          }}
        />
      )}
      {isCaseMissing ? <FormMessage>Bitte wählen Sie eine Akte aus.</FormMessage> : null}
      <form.AppField name="activity">
        {(field) => (
          <field.SelectField
            label="Tätigkeit"
            options={activities.map((value) => ({ value, label: activityLabels[value] }))}
          />
        )}
      </form.AppField>
      <form.AppField name="description">
        {(field) => (
          <field.TextareaField
            label="Beschreibung (steht auf der Rechnung)"
            className="min-h-20"
          />
        )}
      </form.AppField>
      <div className="grid gap-5 sm:grid-cols-3">
        <form.AppField name="performedOn">
          {(field) => <field.TextField label="Datum" type="date" max={getToday()} />}
        </form.AppField>
        <form.AppField name="duration">
          {(field) => <field.TextField label="Dauer (Std.)" placeholder="1:30" />}
        </form.AppField>
        <form.AppField name="hourlyRate">
          {(field) => <field.TextField label="Satz in €" placeholder="Wie vereinbart" />}
        </form.AppField>
      </div>
      <form.AppField name="billable">
        {(field) => (
          <field.CheckboxField
            label="Abrechenbar"
            description="Nicht abrechenbare Zeiten erscheinen auf keiner Rechnung."
          />
        )}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton>{entry ? "Änderungen speichern" : "Zeit speichern"}</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
