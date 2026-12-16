"use client"

import * as React from "react"
import { FormMessage } from "@/components/form/form-message"
import { TextLink } from "@/components/text-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { UnreadNotice } from "@/features/documents/components/unread-notice"
import { useDocuments, useLinkDocument } from "@/features/documents/hooks/use-documents"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import { markTerms } from "@/features/documents/lib/search-terms"
import {
  documentCategories,
  documentCategoryLabels,
  fileTypes,
  type DocumentItem,
} from "@/features/documents/types/document"
import { formatDateTime } from "@/lib/format-date"
import { formatSize } from "@/lib/format-size"

function Marked({ text, search }: { text: string; search: string }) {
  return markTerms(text, search).map((part, index) =>
    part.isMatch ? (
      <mark key={index} className="rounded-sm bg-secondary-foreground/20 text-inherit">
        {part.text}
      </mark>
    ) : (
      part.text
    )
  )
}

function DocumentRow({
  document,
  search,
  showClient,
  isInCase,
}: {
  document: DocumentItem
  search: string
  showClient: boolean
  isInCase: boolean
}) {
  const link = useLinkDocument()
  return (
    <li className="border-t px-5 py-3.5 text-sm first:border-t-0">
      <p className="flex flex-wrap items-center gap-2">
        <TextLink href={`/documents/${document.id}`}>{document.title}</TextLink>
        <Badge variant="outline">{documentCategoryLabels[document.category]}</Badge>
        {document.isNew ? <Badge>Neu</Badge> : null}
        {document.fromClient ? (
          <Badge variant="secondary">Vom Mandanten</Badge>
        ) : document.sharedVersion ? (
          <Badge variant="secondary">Freigegeben</Badge>
        ) : null}
      </p>
      <p className="mt-0.5 text-muted-foreground">
        {fileTypes[document.fileType]}, {formatSize(document.size)} · Version{" "}
        {document.currentVersion} · {formatDateTime(document.updatedAt)}, {document.updatedBy}
        {showClient && document.clientName ? ` · ${document.clientName}` : ""}
        {!isInCase && document.caseReference ? ` · Akte ${document.caseReference}` : ""}
      </p>
      {document.snippet ? (
        <p className="mt-1.5 break-words">
          … <Marked text={document.snippet} search={search} /> …
        </p>
      ) : null}
      {isInCase ? (
        <Button
          variant="ghost"
          size="sm"
          className="mt-1 -ml-2.5"
          aria-label={`${document.title} aus der Akte nehmen`}
          disabled={link.isPending}
          onClick={() => link.mutate({ id: document.id, caseId: "" })}
        >
          Aus der Akte nehmen
        </Button>
      ) : null}
      {link.error ? (
        <p role="alert" className="mt-1 text-destructive">
          {getDocumentErrorMessage(link.error)}
        </p>
      ) : null}
    </li>
  )
}

/** All documents, or those of one client or case. */
export function DocumentList({ clientId, caseId }: { clientId?: string; caseId?: string }) {
  const [search, setSearch] = React.useState("")
  const [category, setCategory] = React.useState("")
  const deferredSearch = React.useDeferredValue(search.trim())
  const { data, error, isPending } = useDocuments({
    search: deferredSearch || undefined,
    category: documentCategories.find((value) => value === category),
    clientId,
    caseId,
  })
  const isFiltered = Boolean(deferredSearch || category)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-3">
        <Input
          type="search"
          aria-label="Dokumente durchsuchen"
          placeholder="Titel, Mandant oder Inhalt suchen"
          className="h-10 w-full bg-card sm:w-80"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <NativeSelect
          aria-label="Nach Art filtern"
          className="h-10 bg-card"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <NativeSelectOption value="">Alle Arten</NativeSelectOption>
          {documentCategories.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {documentCategoryLabels[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      {data ? <UnreadNotice files={data.unread} /> : null}
      {error ? <FormMessage>{getDocumentErrorMessage(error)}</FormMessage> : null}
      {isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Dokumente werden geladen …
        </p>
      ) : null}
      {data?.documents.length ? (
        <ul aria-label="Dokumente" className="rounded-[8px] border bg-card">
          {data.documents.map((document) => (
            <DocumentRow
              key={document.id}
              document={document}
              search={deferredSearch}
              showClient={!clientId && !caseId}
              isInCase={Boolean(caseId)}
            />
          ))}
        </ul>
      ) : data ? (
        <p className="rounded-[8px] border bg-card px-5 py-12 text-center text-sm text-muted-foreground">
          {isFiltered ? "Keine passenden Dokumente gefunden." : "Noch keine Dokumente."}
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
