"use client"

import * as React from "react"
import { FormMessage } from "@/components/form/form-message"
import { PanelEmpty } from "@/components/panel"
import { PdfPreview } from "@/features/documents/components/pdf-preview"
import { useDocumentFile } from "@/features/documents/hooks/use-documents"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import type { DocumentVersion } from "@/features/documents/types/document"

function ImagePreview({ data, type, title }: { data: ArrayBuffer; type: string; title: string }) {
  const [url, setUrl] = React.useState<string>()
  React.useEffect(() => {
    const created = URL.createObjectURL(new Blob([data], { type }))
    // Deferred, because the effect runs twice in development.
    const frame = requestAnimationFrame(() => setUrl(created))
    return () => {
      cancelAnimationFrame(frame)
      URL.revokeObjectURL(created)
    }
  }, [data, type])
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- a local file, not optimizable
    <img src={url} alt={title} className="mx-auto max-h-[80svh] max-w-full p-4" />
  ) : null
}

const isPreviewable = (type: string) =>
  type === "application/pdf" || type === "text/plain" || type.startsWith("image/")

export function DocumentPreview({
  documentId,
  title,
  version,
}: {
  documentId: string
  title: string
  version: DocumentVersion
}) {
  const { fileType, number } = version
  const { data, error } = useDocumentFile(documentId, number, isPreviewable(fileType))
  if (!isPreviewable(fileType)) {
    return (
      <PanelEmpty>
        Für dieses Format gibt es keine Vorschau. Bitte laden Sie die Datei herunter.
      </PanelEmpty>
    )
  }
  if (error) {
    return (
      <div className="p-5">
        <FormMessage>{getDocumentErrorMessage(error)}</FormMessage>
      </div>
    )
  }
  if (!data) return <PanelEmpty>Vorschau wird geladen …</PanelEmpty>
  if (fileType === "application/pdf") return <PdfPreview key={number} data={data} />
  if (fileType === "text/plain") {
    return (
      <pre className="max-h-[80svh] overflow-auto p-5 font-sans text-sm break-words whitespace-pre-wrap">
        {new TextDecoder().decode(data)}
      </pre>
    )
  }
  return <ImagePreview data={data} type={fileType} title={title} />
}
