"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { DraftPanel } from "@/features/ai/components/draft-panel"
import { MarkupHint } from "@/features/documents/components/markup-hint"
import { PlaceholderWarning } from "@/features/documents/components/placeholder-warning"
import { useGenerateVersion } from "@/features/documents/hooks/use-documents"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import { findPlaceholders } from "@/features/documents/lib/placeholders"
import {
  generatedFormatLabels,
  generateVersionSchema,
  type GenerateVersionValues,
} from "@/features/documents/types/document"
import { useAppForm } from "@/hooks/use-app-form"

const formatOptions = Object.entries(generatedFormatLabels).map(
  ([value, label]) => ({
    value,
    label,
  })
)

/** Continues a document that was written here; saving adds a version. */
export function RewriteForm({
  documentId,
  clientId,
  caseId,
  source,
  onSaved,
}: {
  documentId: string
  clientId: string
  caseId: string
  source: { content: string; format: GenerateVersionValues["format"] }
  onSaved: () => void
}) {
  const generate = useGenerateVersion(documentId)
  const form = useAppForm({
    defaultValues: { ...source, note: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: generateVersionSchema },
    onSubmit: async ({ value }) => {
      if (findPlaceholders(value.content).length) return
      try {
        await generate.mutateAsync(generateVersionSchema.parse(value))
        onSaved()
      } catch {
        // Shown through `generate.error`.
      }
    },
  })
  return (
    <>
      <form.Subscribe selector={(state) => state.values.content}>
        {(content) => (
          <DraftPanel
            content={content}
            clientId={clientId}
            caseId={caseId}
            onDraft={(draft) => form.setFieldValue("content", draft)}
          />
        )}
      </form.Subscribe>
      <Panel title="Text bearbeiten">
        <form
          noValidate
          className="flex flex-col gap-5 p-5"
          onSubmit={(event) => {
            event.preventDefault()
            void form.handleSubmit()
          }}
        >
          <form.AppField name="content">
            {(field) => (
              <field.TextareaField
                label="Inhalt des Dokuments"
                className="min-h-72"
              />
            )}
          </form.AppField>
          <MarkupHint />
          <form.Subscribe selector={(state) => state.values.content}>
            {(content) => <PlaceholderWarning content={content} />}
          </form.Subscribe>
          <div className="grid gap-5 sm:grid-cols-2">
            <form.AppField name="note">
              {(field) => (
                <field.TextField
                  label="Was ist neu? (optional)"
                  autoComplete="off"
                />
              )}
            </form.AppField>
            <form.AppField name="format">
              {(field) => (
                <field.SelectField label="Format" options={formatOptions} />
              )}
            </form.AppField>
          </div>
          {generate.error ? (
            <FormMessage>{getDocumentErrorMessage(generate.error)}</FormMessage>
          ) : null}
          <form.AppForm>
            <form.SubmitButton className="w-auto self-start px-4">
              Als neue Version speichern
            </form.SubmitButton>
          </form.AppForm>
        </form>
      </Panel>
    </>
  )
}
