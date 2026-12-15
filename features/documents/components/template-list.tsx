"use client"

import { PlusIcon } from "lucide-react"
import Link from "next/link"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Button } from "@/components/ui/button"
import { useTemplates } from "@/features/documents/hooks/use-templates"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import { documentCategoryLabels } from "@/features/documents/types/document"
import { formatDate } from "@/lib/format-date"

export function TemplateList() {
  const { data, error } = useTemplates()
  return (
    <Panel
      title="Vorlagen"
      action={
        <Button variant="outline" size="sm" render={<Link href="/documents/templates/new" />}>
          <PlusIcon />
          Vorlage anlegen
        </Button>
      }
    >
      {error ? (
        <div className="p-5">
          <FormMessage>{getDocumentErrorMessage(error)}</FormMessage>
        </div>
      ) : !data ? (
        <PanelEmpty>Vorlagen werden geladen …</PanelEmpty>
      ) : data.length ? (
        <ul>
          {data.map((template) => (
            <li
              key={template.id}
              className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5 text-sm first:border-t-0"
            >
              <div className="min-w-0">
                <TextLink href={`/documents/templates/${template.id}`}>{template.title}</TextLink>
                <p className="mt-0.5 text-muted-foreground">
                  {documentCategoryLabels[template.category]} · zuletzt geändert am{" "}
                  {formatDate(template.updatedAt)} von {template.updatedBy}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                aria-label={`${template.title} verwenden`}
                render={<Link href={`/documents/new?template=${template.id}`} />}
              >
                Verwenden
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <PanelEmpty>
          Noch keine Vorlagen. Eine Vorlage ist ein Text mit Platzhaltern, etwa für Vollmachten
          oder Anschreiben.
        </PanelEmpty>
      )}
    </Panel>
  )
}
