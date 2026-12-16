"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { Panel } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Field, FieldLabel } from "@/components/ui/field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { CaseSelect } from "@/features/cases/components/case-select"
import { ClientPicker } from "@/features/clients/components/client-picker"
import { DraftPanel } from "@/features/ai/components/draft-panel"
import { MarkupHint } from "@/features/documents/components/markup-hint"
import { PlaceholderWarning } from "@/features/documents/components/placeholder-warning"
import { useGenerateDocument } from "@/features/documents/hooks/use-documents"
import {
  useFillPlaceholders,
  useTemplates,
} from "@/features/documents/hooks/use-templates"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import { findPlaceholders } from "@/features/documents/lib/placeholders"
import {
  documentCategoryLabels,
  generatedFormatLabels,
  generateSchema,
  type GenerateValues,
  type Template,
} from "@/features/documents/types/document"
import { useAppForm } from "@/hooks/use-app-form"

const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))

/** Writes a document, usually from a template with the client's data. */
export function NewDocument({
  client,
  caseId = "",
  templateId,
  replyTo = null,
}: {
  client: { id: string; name: string } | null
  /** One of the client's cases. */
  caseId?: string
  templateId: string
  /** The document that the new one answers. */
  replyTo?: { id: string; title: string } | null
}) {
  const { data: templates, error } = useTemplates()
  const heading = (
    <PageHeading
      title="Dokument erstellen"
      description={
        <TextLink href="/documents">Zurück zu den Dokumenten</TextLink>
      }
    />
  )
  return (
    <>
      {heading}
      <div className="mt-7">
        {templates ? (
          <DocumentForm
            client={client}
            caseId={caseId}
            templates={templates}
            initialTemplateId={templateId}
            replyTo={replyTo}
          />
        ) : error ? (
          <FormMessage>{getDocumentErrorMessage(error)}</FormMessage>
        ) : (
          <p role="status" className="text-sm text-muted-foreground">
            Vorlagen werden geladen …
          </p>
        )}
      </div>
    </>
  )
}

function DocumentForm({
  client,
  caseId,
  templates,
  initialTemplateId,
  replyTo,
}: {
  client: { id: string; name: string } | null
  caseId: string
  templates: Template[]
  initialTemplateId: string
  replyTo: { id: string; title: string } | null
}) {
  const router = useRouter()
  const id = React.useId()
  const generate = useGenerateDocument()
  const fill = useFillPlaceholders()
  const initial = templates.find(
    (template) => template.id === initialTemplateId
  )
  const [templateId, setTemplateId] = React.useState(initial?.id ?? "")
  const defaultValues: GenerateValues = {
    title:
      initial?.title ??
      (replyTo ? `Antwort auf ${replyTo.title}`.slice(0, 200) : ""),
    category: initial?.category ?? "correspondence",
    clientId: client?.id ?? "",
    caseId,
    content: initial?.content ?? "",
    format: "docx",
  }
  const form = useAppForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: generateSchema },
    onSubmit: async ({ value }) => {
      // The warning below the text says which ones.
      if (findPlaceholders(value.content).length) return
      try {
        const saved = await generate.mutateAsync(generateSchema.parse(value))
        router.push(`/documents/${saved.id}`)
      } catch {
        // Shown through `generate.error`.
      }
    },
  })

  /** Fills in what is known; the rest can be filled when a client or case is chosen. */
  const fillIn = () => {
    const { content, clientId, caseId } = form.state.values
    if (!findPlaceholders(content).length) return
    fill.mutate(
      { content, clientId, caseId },
      {
        onSuccess: (filled) => {
          // Unless the user has gone on writing in the meantime.
          if (form.state.values.content === content) {
            form.setFieldValue("content", filled.content)
          }
        },
      }
    )
  }

  const chooseTemplate = (value: string) => {
    setTemplateId(value)
    const template = templates.find((entry) => entry.id === value)
    if (!template) return
    form.setFieldValue("title", template.title)
    form.setFieldValue("category", template.category)
    form.setFieldValue("content", template.content)
    fillIn()
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <Panel title="Angaben">
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <Field className="gap-2">
            <FieldLabel htmlFor={`${id}-template`}>
              Vorlage (ersetzt den Text)
            </FieldLabel>
            <NativeSelect
              id={`${id}-template`}
              className="w-full"
              value={templateId}
              onChange={(event) => chooseTemplate(event.target.value)}
            >
              <NativeSelectOption value="">Ohne Vorlage</NativeSelectOption>
              {templates.map((template) => (
                <NativeSelectOption key={template.id} value={template.id}>
                  {template.title}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
          <form.AppField name="clientId">
            {(field) => (
              <ClientPicker
                initialName={client?.name ?? ""}
                value={field.state.value}
                onChange={(clientId) => {
                  field.handleChange(clientId)
                  form.setFieldValue("caseId", "")
                  if (clientId) fillIn()
                }}
              />
            )}
          </form.AppField>
          <form.Subscribe selector={(state) => state.values.clientId}>
            {(clientId) => (
              <form.AppField name="caseId">
                {(field) => (
                  <CaseSelect
                    clientId={clientId}
                    value={field.state.value}
                    onChange={(caseId) => {
                      field.handleChange(caseId)
                      if (caseId) fillIn()
                    }}
                  />
                )}
              </form.AppField>
            )}
          </form.Subscribe>
          <form.AppField name="title">
            {(field) => (
              <field.TextField label="Bezeichnung" autoComplete="off" />
            )}
          </form.AppField>
          <form.AppField name="category">
            {(field) => (
              <field.SelectField
                label="Art"
                options={toOptions(documentCategoryLabels)}
              />
            )}
          </form.AppField>
          <form.AppField name="format">
            {(field) => (
              <field.SelectField
                label="Format"
                options={toOptions(generatedFormatLabels)}
              />
            )}
          </form.AppField>
        </div>
      </Panel>
      <form.Subscribe selector={(state) => state.values}>
        {({ content, clientId, caseId }) => (
          <DraftPanel
            content={content}
            clientId={clientId}
            caseId={caseId}
            source={replyTo}
            onDraft={(draft) => form.setFieldValue("content", draft)}
          />
        )}
      </form.Subscribe>
      <Panel title="Text">
        <div className="flex flex-col gap-3 p-5">
          <form.AppField name="content">
            {(field) => (
              <field.TextareaField
                label="Inhalt des Dokuments"
                className="min-h-96"
              />
            )}
          </form.AppField>
          <MarkupHint />
          <form.Subscribe selector={(state) => state.values.content}>
            {(content) => <PlaceholderWarning content={content} />}
          </form.Subscribe>
        </div>
      </Panel>
      {generate.error || fill.error ? (
        <FormMessage>
          {getDocumentErrorMessage(generate.error ?? fill.error)}
        </FormMessage>
      ) : null}
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-5">
          Dokument erstellen
        </form.SubmitButton>
      </form.AppForm>
    </form>
  )
}
