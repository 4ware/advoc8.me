"use client"

import * as React from "react"
import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { useDocumentText, useIsReading, useReadTexts } from "@/features/documents/hooks/use-documents"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import type { DocumentDetail } from "@/features/documents/types/document"

/** The text that search and AI work with, to check what was recognized. */
export function TextPanel({ document }: { document: DocumentDetail }) {
  const [isOpen, setIsOpen] = React.useState(false)
  const version = document.versions.find(({ number }) => number === document.currentVersion)!
  const { data, error } = useDocumentText(document.id, version.number, isOpen)
  const read = useReadTexts()
  const isReading = useIsReading()
  if (version.textStatus === "pending") return null
  return (
    <Panel
      title="Erkannter Text"
      action={
        <div className="flex flex-wrap gap-2">
          {document.source ? null : (
            <Button
              variant="outline"
              size="sm"
              disabled={isReading}
              onClick={() =>
                read.mutate([
                  { id: document.id, version: version.number, fileType: version.fileType },
                ])
              }
            >
              {isReading ? "Wird gelesen …" : "Neu lesen"}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            aria-expanded={isOpen}
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? "Text ausblenden" : "Text anzeigen"}
          </Button>
        </div>
      }
    >
      {read.error ? (
        <div className="p-5">
          <FormMessage>Der Text konnte nicht gelesen werden.</FormMessage>
        </div>
      ) : null}
      {!isOpen ? (
        <PanelEmpty>
          {version.textStatus === "empty"
            ? "In diesem Dokument wurde kein Text gefunden."
            : "Mit diesem Text arbeiten Suche und KI. Scans werden in Ihrem Browser gelesen und können Lesefehler enthalten."}
        </PanelEmpty>
      ) : error ? (
        <div className="p-5">
          <FormMessage>{getDocumentErrorMessage(error)}</FormMessage>
        </div>
      ) : data ? (
        <p
          tabIndex={0}
          aria-label="Erkannter Text des Dokuments"
          role="region"
          className="max-h-96 overflow-y-auto p-5 text-sm break-words whitespace-pre-line"
        >
          {data.text || "Kein Text gefunden."}
        </p>
      ) : (
        <p role="status" className="p-5 text-sm text-muted-foreground">
          Text wird geladen …
        </p>
      )}
    </Panel>
  )
}
