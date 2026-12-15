"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { CaseSelect } from "@/features/cases/components/case-select"
import { ClientPicker } from "@/features/clients/components/client-picker"
import { useUpdateDocument } from "@/features/documents/hooks/use-documents"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import {
  documentCategoryLabels,
  documentInputSchema,
  type DocumentDetail,
} from "@/features/documents/types/document"
import { useAppForm } from "@/hooks/use-app-form"

const categoryOptions = Object.entries(documentCategoryLabels).map(([value, label]) => ({
  value,
  label,
}))

export function DocumentDetailsForm({ document }: { document: DocumentDetail }) {
  const update = useUpdateDocument(document.id)
  const form = useAppForm({
    defaultValues: documentInputSchema.parse(document),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: documentInputSchema },
    onSubmit: ({ value }) =>
      update.mutateAsync(documentInputSchema.parse(value)).then(
        () => {},
        () => {} // Shown through `update.error`.
      ),
  })
  return (
    <Panel title="Angaben">
      <form
        noValidate
        className="grid gap-5 p-5 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <form.AppField name="title">
          {(field) => <field.TextField label="Bezeichnung" autoComplete="off" />}
        </form.AppField>
        <form.AppField name="category">
          {(field) => <field.SelectField label="Art" options={categoryOptions} />}
        </form.AppField>
        <form.AppField name="clientId">
          {(field) => (
            <div className="flex flex-col gap-2">
              <ClientPicker
                initialName={document.clientName ?? ""}
                value={field.state.value}
                onChange={(clientId) => {
                  field.handleChange(clientId)
                  form.setFieldValue("caseId", "")
                }}
              />
              {document.sharedVersion && field.state.value !== document.clientId ? (
                <p className="text-xs text-muted-foreground">
                  Beim Speichern endet die Freigabe für den bisherigen Mandanten.
                </p>
              ) : null}
            </div>
          )}
        </form.AppField>
        <form.Subscribe selector={(state) => state.values.clientId}>
          {(clientId) => (
            <form.AppField name="caseId">
              {(field) => (
                <CaseSelect
                  clientId={clientId}
                  value={field.state.value}
                  onChange={field.handleChange}
                />
              )}
            </form.AppField>
          )}
        </form.Subscribe>
        <div className="flex flex-col gap-4 sm:col-span-2">
          {update.error ? (
            <FormMessage>{getDocumentErrorMessage(update.error)}</FormMessage>
          ) : update.isSuccess ? (
            <FormMessage tone="success">Die Angaben sind gespeichert.</FormMessage>
          ) : null}
          <form.AppForm>
            <form.SubmitButton className="w-auto self-start px-4">
              Angaben speichern
            </form.SubmitButton>
          </form.AppForm>
        </div>
      </form>
    </Panel>
  )
}
