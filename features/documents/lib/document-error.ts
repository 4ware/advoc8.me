import { documentErrorSchema, type DocumentErrorCode } from "@/features/documents/types/document"

export const documentHttpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_REFERENCE: 400,
  UNSUPPORTED_FILE: 400,
  FILE_TOO_LARGE: 413,
  PLACEHOLDERS_LEFT: 400,
  NO_CLIENT: 409,
  IS_INVOICE: 409,
  FAILED: 500,
} as const satisfies Record<DocumentErrorCode, number>

/** Thrown by the services, answered as `{ code }` by the API. */
export class DocumentError extends Error {
  constructor(readonly code: DocumentErrorCode) {
    super(code)
  }
}

const fallback = "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."

const messages: Record<DocumentErrorCode, string> = {
  UNAUTHORIZED: "Bitte melden Sie sich erneut an.",
  FORBIDDEN: "Dafür fehlt Ihnen die Berechtigung.",
  NOT_FOUND: "Dieses Dokument existiert nicht mehr. Bitte laden Sie die Seite neu.",
  INVALID_REFERENCE: "Der ausgewählte Mandant oder die Akte ist nicht mehr verfügbar.",
  UNSUPPORTED_FILE:
    "Dieses Dateiformat geht leider nicht. Möglich sind PDF, Word (DOCX), Excel (XLSX), ODT, JPG, PNG und TXT.",
  FILE_TOO_LARGE: "Die Datei ist zu groß. Möglich sind höchstens 25 MB.",
  PLACEHOLDERS_LEFT: "Bitte ersetzen Sie zuerst alle Platzhalter in {{…}}.",
  NO_CLIENT: "Nur Dokumente eines Mandanten lassen sich freigeben.",
  IS_INVOICE:
    "Gestellte Rechnungen müssen aufbewahrt werden. Sie lassen sich weder löschen noch verschieben oder ersetzen.",
  FAILED: fallback,
}

/** A failed request with a German message for the user. */
export class DocumentRequestError extends Error {
  constructor(value: unknown) {
    const parsed = documentErrorSchema.safeParse(value)
    super(parsed.success ? messages[parsed.data.code] : fallback)
    this.name = "DocumentRequestError"
  }
}

/** Turns Eden's `{ data, error }` into a value or a thrown error. */
export async function unwrapDocument<T>(
  request: Promise<{ data: T | null; error: { value: unknown } | null }>
) {
  const { data, error } = await request
  if (error) throw new DocumentRequestError(error.value)
  return data as T
}

export function getDocumentErrorMessage(error: unknown) {
  return error instanceof DocumentRequestError ? error.message : fallback
}
