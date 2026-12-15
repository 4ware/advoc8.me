"use client"

import * as React from "react"
import { LinkIcon } from "lucide-react"
import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { useDocuments, useLinkDocument } from "@/features/documents/hooks/use-documents"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import { documentCategoryLabels } from "@/features/documents/types/document"

function AvailableDocuments({ caseId }: { caseId: string }) {
  const [search, setSearch] = React.useState("")
  const deferredSearch = React.useDeferredValue(search.trim())
  const { data, error } = useDocuments({
    availableFor: caseId,
    search: deferredSearch || undefined,
  })
  const link = useLinkDocument()
  return (
    <div className="flex flex-col gap-4">
      <Input
        type="search"
        aria-label="Vorhandene Dokumente suchen"
        placeholder="Titel oder Inhalt suchen"
        className="h-10"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {error || link.error ? (
        <FormMessage>{getDocumentErrorMessage(link.error ?? error)}</FormMessage>
      ) : null}
      {data?.documents.length ? (
        <ul aria-label="Vorhandene Dokumente" className="rounded-md border">
          {data.documents.map((document) => (
            <li
              key={document.id}
              className="flex items-center gap-3 border-t px-3 py-2.5 text-sm first:border-t-0"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium break-words">{document.title}</p>
                <p className="text-muted-foreground">
                  {documentCategoryLabels[document.category]}
                  {document.clientId ? "" : " · noch ohne Mandant"}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                aria-label={`${document.title} in die Akte legen`}
                disabled={link.isPending}
                onClick={() => link.mutate({ id: document.id, caseId })}
              >
                Hinzufügen
              </Button>
            </li>
          ))}
        </ul>
      ) : data ? (
        <p className="text-sm text-muted-foreground">
          {deferredSearch
            ? "Keine passenden Dokumente gefunden."
            : "Es gibt keine weiteren Dokumente ohne Akte."}
        </p>
      ) : null}
      {data?.unread.length ? (
        <p className="text-sm text-muted-foreground">
          {data.unread.length === 1
            ? "Ein Dokument ist noch nicht durchsuchbar."
            : `${data.unread.length} Dokumente sind noch nicht durchsuchbar.`}
        </p>
      ) : null}
      {data && data.total > data.documents.length ? (
        <p className="text-sm text-muted-foreground">
          {data.documents.length} von {data.total} Dokumenten. Bitte grenzen Sie die Suche ein.
        </p>
      ) : null}
    </div>
  )
}

/** Puts documents the Kanzlei already has into the case. */
export function LinkDocuments({ caseId }: { caseId: string }) {
  const [isOpen, setIsOpen] = React.useState(false)
  return (
    <>
      <Button variant="outline" className="h-10 px-4" onClick={() => setIsOpen(true)}>
        <LinkIcon />
        Vorhandenes hinzufügen
      </Button>
      <FormDialog
        title="Vorhandenes Dokument hinzufügen"
        description="Dokumente dieses Mandanten und solche ohne Mandant, die noch in keiner Akte liegen."
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <AvailableDocuments caseId={caseId} />
      </FormDialog>
    </>
  )
}
