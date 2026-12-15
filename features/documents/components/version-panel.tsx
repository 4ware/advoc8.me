"use client"

import * as React from "react"
import { DownloadIcon } from "lucide-react"
import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { FileUploader } from "@/features/documents/components/file-uploader"
import {
  useDownload,
  useRestoreVersion,
} from "@/features/documents/hooks/use-documents"
import { useUploader } from "@/features/documents/hooks/use-uploader"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import {
  fileTypes,
  type DocumentDetail,
  type DocumentVersion,
} from "@/features/documents/types/document"
import { formatDateTime } from "@/lib/format-date"
import { formatSize } from "@/lib/format-size"

const textStatusHints: Record<DocumentVersion["textStatus"], string> = {
  done: "",
  pending: "Noch nicht durchsuchbar",
  partial: "Nur der Anfang ist durchsuchbar",
  empty: "Kein Text gefunden",
}

function UploadVersionForm({ documentId, onDone }: { documentId: string; onDone: () => void }) {
  const id = React.useId()
  const uppy = useUploader({
    endpoint: `/api/documents/${documentId}/versions`,
    meta: { note: "" },
    maxFiles: 1,
  })
  return (
    <div className="flex flex-col gap-5">
      <Field className="gap-2">
        <FieldLabel htmlFor={`${id}-note`}>Was ist neu? (optional)</FieldLabel>
        <Input
          id={`${id}-note`}
          className="h-10"
          maxLength={500}
          onChange={(event) => uppy.setMeta({ note: event.target.value })}
        />
      </Field>
      <FileUploader uppy={uppy} onDone={onDone} />
    </div>
  )
}

/** Every version with its file; the one shown in the preview is marked. */
export function VersionPanel({
  document,
  shownVersion,
  onShow,
}: {
  document: DocumentDetail
  shownVersion: number
  onShow: (version: number) => void
}) {
  const [open, setOpen] = React.useState(false)
  const download = useDownload(document.id)
  const restore = useRestoreVersion(document.id)
  const error = download.error ?? restore.error
  return (
    <Panel
      title="Versionen"
      action={
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          Neue Version hochladen
        </Button>
      }
    >
      <ul>
        {document.versions.map((version) => (
          <li
            key={version.number}
            className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5 text-sm first:border-t-0"
          >
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                Version {version.number}
                {version.number === document.currentVersion ? (
                  <Badge variant="outline">Aktuell</Badge>
                ) : null}
                {version.number === document.sharedVersion ? (
                  <Badge variant="secondary">Freigegeben</Badge>
                ) : null}
              </p>
              <p className="mt-0.5 break-words text-muted-foreground">
                {version.fileName} ({fileTypes[version.fileType]}, {formatSize(version.size)}) ·{" "}
                {formatDateTime(version.createdAt)}, {version.createdBy}
              </p>
              {version.note ? <p className="mt-0.5 break-words">{version.note}</p> : null}
              {textStatusHints[version.textStatus] ? (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {textStatusHints[version.textStatus]}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              {version.number === shownVersion ? null : (
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Version ${version.number} ansehen`}
                  onClick={() => onShow(version.number)}
                >
                  Ansehen
                </Button>
              )}
              {version.number === document.currentVersion ? null : (
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Version ${version.number} wiederherstellen`}
                  disabled={restore.isPending}
                  onClick={() =>
                    restore.mutate(version.number, {
                      onSuccess: (saved) => onShow(saved.version),
                    })
                  }
                >
                  Wiederherstellen
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                aria-label={`Version ${version.number} herunterladen`}
                disabled={download.isPending}
                onClick={() => download.mutate(version)}
              >
                <DownloadIcon />
                Herunterladen
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {error ? (
        <div className="border-t p-5">
          <FormMessage>{getDocumentErrorMessage(error)}</FormMessage>
        </div>
      ) : null}
      <FormDialog
        title="Neue Version hochladen"
        description="Die bisherigen Versionen bleiben erhalten."
        open={open}
        onOpenChange={setOpen}
      >
        <UploadVersionForm
          documentId={document.id}
          onDone={() => {
            setOpen(false)
            onShow(0)
          }}
        />
      </FormDialog>
    </Panel>
  )
}
