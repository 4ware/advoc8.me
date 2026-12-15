"use client"

import * as React from "react"
import { revalidateLogic } from "@tanstack/react-form"
import { useRouter } from "next/navigation"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { Panel } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Button } from "@/components/ui/button"
import { MarkupHint } from "@/features/documents/components/markup-hint"
import {
  useDeleteTemplate,
  useSaveTemplate,
  useTemplates,
} from "@/features/documents/hooks/use-templates"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import { placeholders } from "@/features/documents/lib/placeholders"
import {
  documentCategoryLabels,
  templateInputSchema,
  type Template,
  type TemplateInput,
} from "@/features/documents/types/document"
import { useAppForm } from "@/hooks/use-app-form"

const categoryOptions = Object.entries(documentCategoryLabels).map(([value, label]) => ({
  value,
  label,
}))
const emptyTemplate: TemplateInput = { title: "", category: "correspondence", content: "" }

function DeleteTemplate({ template }: { template: Template }) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const remove = useDeleteTemplate(template.id)
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Löschen
      </Button>
      <ConfirmDialog
        title="Vorlage löschen?"
        description="Dokumente, die daraus entstanden sind, bleiben erhalten."
        confirmLabel="Vorlage löschen"
        error={remove.error ? getDocumentErrorMessage(remove.error) : undefined}
        isPending={remove.isPending}
        open={open}
        onOpenChange={setOpen}
        onConfirm={() =>
          remove.mutate(undefined, { onSuccess: () => router.push("/documents/templates") })
        }
      />
    </>
  )
}

function TemplateEditor({ template }: { template?: Template }) {
  const router = useRouter()
  const save = useSaveTemplate(template?.id)
  const formRef = React.useRef<HTMLFormElement>(null)
  const form = useAppForm({
    defaultValues: template ? templateInputSchema.parse(template) : emptyTemplate,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: templateInputSchema },
    onSubmit: async ({ value }) => {
      try {
        await save.mutateAsync(templateInputSchema.parse(value))
      } catch {
        return // Shown through `save.error`.
      }
      router.push("/documents/templates")
    },
  })

  /** Puts a placeholder where the cursor is. */
  const insert = (name: string) => {
    const textarea = formRef.current?.querySelector("textarea")
    if (!textarea) return
    const { selectionStart, selectionEnd, value } = textarea
    const text = `{{${name}}}`
    form.setFieldValue("content", value.slice(0, selectionStart) + text + value.slice(selectionEnd))
    requestAnimationFrame(() => {
      textarea.focus()
      textarea.setSelectionRange(selectionStart + text.length, selectionStart + text.length)
    })
  }

  return (
    <>
      <PageHeading
        title={template ? template.title : "Vorlage anlegen"}
        description={<TextLink href="/documents/templates">Zurück zu den Vorlagen</TextLink>}
      >
        {template ? <DeleteTemplate template={template} /> : null}
      </PageHeading>
      <form
        ref={formRef}
        noValidate
        className="mt-7 flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          void form.handleSubmit()
        }}
      >
        <Panel title="Vorlage">
          <div className="grid gap-5 p-5 sm:grid-cols-2">
            <form.AppField name="title">
              {(field) => <field.TextField label="Bezeichnung" autoComplete="off" />}
            </form.AppField>
            <form.AppField name="category">
              {(field) => <field.SelectField label="Art" options={categoryOptions} />}
            </form.AppField>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <form.AppField name="content">
                {(field) => <field.TextareaField label="Text" className="min-h-96" />}
              </form.AppField>
              <MarkupHint />
            </div>
            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-medium">Platzhalter einfügen</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {Object.entries(placeholders).map(([name, label]) => (
                  <Button
                    key={name}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => insert(name)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </fieldset>
          </div>
        </Panel>
        {save.error ? <FormMessage>{getDocumentErrorMessage(save.error)}</FormMessage> : null}
        <form.AppForm>
          <form.SubmitButton className="w-auto self-start px-5">Vorlage speichern</form.SubmitButton>
        </form.AppForm>
      </form>
    </>
  )
}

export const NewTemplate = () => <TemplateEditor />

export function EditTemplate({ templateId }: { templateId: string }) {
  const { data, error } = useTemplates()
  const template = data?.find(({ id }) => id === templateId)
  if (template) return <TemplateEditor key={template.id} template={template} />
  return (
    <div className="flex flex-col items-start gap-4">
      {error || data ? (
        <FormMessage>
          {error ? getDocumentErrorMessage(error) : "Diese Vorlage existiert nicht mehr."}
        </FormMessage>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          Vorlage wird geladen …
        </p>
      )}
      <TextLink href="/documents/templates">Zurück zu den Vorlagen</TextLink>
    </div>
  )
}
