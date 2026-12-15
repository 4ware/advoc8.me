"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { useCreateAgreement, useSaveTerms, useTerms } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import {
  billingModelLabels,
  billingModels,
  increments,
  type CaseTerms,
  type Terms,
} from "@/features/billing/types/billing"
import { termsFormSchema, toTermsForm } from "@/features/billing/types/forms"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { getToday } from "@/features/clients/lib/retention"
import { memberPositions, positionLabels } from "@/features/team/types/team"
import { useAppForm } from "@/hooks/use-app-form"
import { formatDate } from "@/lib/format-date"
import { formatMoney } from "@/lib/money"

function TermsForm({
  caseId,
  terms,
  onDone,
}: {
  caseId: string
  terms: Terms
  onDone: () => void
}) {
  const save = useSaveTerms(caseId)
  const form = useAppForm({
    defaultValues: toTermsForm(terms),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: termsFormSchema },
    onSubmit: async ({ value }) => {
      try {
        await save.mutateAsync(termsFormSchema.parse(value))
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
      {save.error ? <FormMessage>{getBillingErrorMessage(save.error)}</FormMessage> : null}
      <form.AppField name="model">
        {(field) => (
          <field.SelectField
            label="Abrechnung"
            options={billingModels.map((value) => ({ value, label: billingModelLabels[value] }))}
          />
        )}
      </form.AppField>
      <form.Subscribe selector={({ values }) => values.model}>
        {(model) => (
          <>
            {model === "hourly" ? (
              <div className="grid gap-5 sm:grid-cols-2">
                <form.AppField name="hourlyRate">
                  {(field) => <field.TextField label="Eigener Satz in € (optional)" />}
                </form.AppField>
                <form.AppField name="increment">
                  {(field) => (
                    <field.SelectField
                      label="Abrechnung je angefangene"
                      options={increments.map((value) => ({
                        value: String(value),
                        label: value === 1 ? "Minute" : `${value} Minuten`,
                      }))}
                    />
                  )}
                </form.AppField>
              </div>
            ) : model === "flat" ? (
              <form.AppField name="flatFee">
                {(field) => <field.TextField label="Pauschale in € (netto)" />}
              </form.AppField>
            ) : null}
            {model === "hourly" ? (
              <p className="-mt-2 text-sm text-muted-foreground">
                Ohne eigenen Satz gelten die Stundensätze des Mandanten, sonst der übliche Satz der
                Kanzlei.
              </p>
            ) : null}
            <form.AppField name="disputeValue">
              {(field) => <field.TextField label="Gegenstandswert in € (optional)" />}
            </form.AppField>
            {model === "rvg" ? null : (
              <form.AppField name="agreedOn">
                {(field) => (
                  <field.TextField
                    label="Vereinbart am (in Textform)"
                    type="date"
                    max={getToday()}
                  />
                )}
              </form.AppField>
            )}
            <form.AppField name="note">
              {(field) => <field.TextareaField label="Weitere Absprachen (optional)" />}
            </form.AppField>
            {model === "hourly" ? (
              <form.AppField name="applyRate">
                {(field) => (
                  <field.CheckboxField
                    label="Satz auch für bereits erfasste Zeiten übernehmen"
                    description="Gilt nur für Zeiten, die noch nicht in einer Rechnung oder einem Entwurf stehen."
                  />
                )}
              </form.AppField>
            ) : null}
          </>
        )}
      </form.Subscribe>
      <form.AppForm>
        <form.SubmitButton>Vergütung speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

/** One rate for everyone, or the client's by position. */
const describeRates = ({ hourlyRate, rates }: CaseTerms) =>
  hourlyRate
    ? `${formatMoney(hourlyRate)} netto`
    : memberPositions
        .map((position) => {
          const rate = rates[position]
          return `${positionLabels[position]}: ${rate === null ? "nicht hinterlegt" : `${formatMoney(rate)} netto`}`
        })
        .join("\n")

function TermsDetails({ terms }: { terms: CaseTerms }) {
  const { model, increment, flatFee, disputeValue, agreedOn, note } = terms
  const rows = [
    ["Abrechnung", billingModelLabels[model]],
    ...(model === "hourly"
      ? [
          [terms.hourlyRate ? "Stundensatz" : "Stundensätze", describeRates(terms)],
          ["Takt", increment === 1 ? "Je angefangene Minute" : `Je angefangene ${increment} Minuten`],
        ]
      : []),
    ...(model === "flat" ? [["Pauschale", `${formatMoney(flatFee)} netto`]] : []),
    ...(disputeValue || model === "rvg"
      ? [["Gegenstandswert", disputeValue ? formatMoney(disputeValue) : "Noch nicht eingetragen"]]
      : []),
    ...(model === "rvg"
      ? []
      : [["Vereinbart am", agreedOn ? formatDate(agreedOn) : "Noch nicht bestätigt"]]),
    ...(note ? [["Absprachen", note]] : []),
  ]
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
      {rows.map(([label, value]) => (
        <React.Fragment key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 break-words whitespace-pre-line">{value}</dd>
        </React.Fragment>
      ))}
    </dl>
  )
}

/** How a case is billed, and the agreement about it. */
export function TermsPanel({ caseId }: { caseId: string }) {
  const { data: terms, error } = useTerms(caseId)
  const [isEditing, setIsEditing] = React.useState(false)
  const agreement = useCreateAgreement(caseId)
  const router = useRouter()
  return (
    <Panel
      title="Vergütung"
      action={
        terms ? (
          <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
            Vergütung ändern
          </Button>
        ) : null
      }
    >
      {error ? (
        <div className="p-5">
          <FormMessage>{getBillingErrorMessage(error)}</FormMessage>
        </div>
      ) : !terms ? (
        <PanelEmpty>Wird geladen …</PanelEmpty>
      ) : (
        <div className="flex flex-col items-start gap-4 p-5">
          <TermsDetails terms={terms} />
          {terms.model === "rvg" ? null : (
            <>
              {terms.agreedOn ? null : (
                <p className="max-w-prose text-sm text-muted-foreground">
                  Eine Vergütungsvereinbarung braucht die Textform (§ 3a RVG). Tragen Sie das Datum
                  ein, sobald sie geschlossen ist.
                </p>
              )}
              <p className="max-w-prose text-sm text-muted-foreground">
                Vor Gericht darf die Vergütung nicht unter der gesetzlichen liegen (§ 4 RVG, § 49b
                BRAO). Bitte vergleichen Sie vor der Schlussrechnung.
              </p>
              {agreement.error ? (
                <FormMessage>{getBillingErrorMessage(agreement.error)}</FormMessage>
              ) : null}
              <Button
                variant="outline"
                disabled={agreement.isPending || agreement.isSuccess}
                onClick={() =>
                  agreement.mutate(undefined, {
                    onSuccess: ({ id }) => router.push(`/documents/${id}`),
                  })
                }
              >
                Vereinbarung als Word-Entwurf erstellen
              </Button>
            </>
          )}
          <FormDialog
            title="Vergütung ändern"
            description="Gilt für diese Akte und künftige Rechnungen."
            open={isEditing}
            onOpenChange={setIsEditing}
          >
            <TermsForm caseId={caseId} terms={terms} onDone={() => setIsEditing(false)} />
          </FormDialog>
        </div>
      )}
    </Panel>
  )
}
