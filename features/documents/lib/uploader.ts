import Uppy from "@uppy/core"
import de from "@uppy/locales/de_DE"
import XHRUpload from "@uppy/xhr-upload"
import { DocumentRequestError } from "@/features/documents/lib/document-error"
import { acceptedFiles, MAX_FILE_BYTES } from "@/features/documents/types/document"

/** Sent along with every file; `title` is filled from the file's name. */
export type UploadMeta = Record<string, string>
export type Uploader = Uppy<UploadMeta, Record<string, unknown>>

/** The German texts of Uppy 6 are incomplete. */
const locale = {
  ...de,
  strings: {
    ...de.strings,
    browseFiles: "auswählen",
    dropPasteFiles: "Dateien hier ablegen oder %{browseFiles}",
    networkError: "Die Verbindung wurde unterbrochen. Bitte versuchen Sie es erneut.",
    removeFileWithFilename: "Datei %{file} entfernen",
    cancelUploadWithFilename: "Hochladen von %{file} abbrechen",
    cancelAllUploads: "Hochladen abbrechen",
    error: "Fehler",
    showErrorDetails: "Fehler anzeigen",
    uploadStalled: "Seit %{seconds} Sekunden geht es nicht voran. Bitte prüfen Sie die Verbindung.",
  },
}

export const getTitle = (fileName: string) =>
  fileName.replace(/\.[^.]+$/, "").trim().slice(0, 200) || "Dokument"

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export function createUploader({
  endpoint,
  meta,
  maxFiles = null,
  onSaved,
}: {
  endpoint: string
  meta: UploadMeta
  maxFiles?: number | null
  /** Gets the answer of the server for each file. */
  onSaved: (body: unknown) => void
}): Uploader {
  const uppy: Uploader = new Uppy<UploadMeta, Record<string, unknown>>({
    locale,
    meta,
    restrictions: {
      maxFileSize: MAX_FILE_BYTES,
      maxNumberOfFiles: maxFiles,
      allowedFileTypes: acceptedFiles.split(","),
    },
  })
  uppy.on("file-added", (file) => uppy.setFileMeta(file.id, { title: getTitle(file.name) }))
  uppy.on("upload-success", (_file, response) => onSaved(response.body))
  return uppy.use(XHRUpload, {
    endpoint,
    allowedMetaFields: Object.keys(meta),
    limit: 2,
    // A lost answer would save the file twice. Users can try again themselves.
    shouldRetry: () => false,
    onAfterResponse: (xhr) => {
      if (xhr.status >= 400) throw new DocumentRequestError(parseJson(xhr.responseText))
    },
  })
}
