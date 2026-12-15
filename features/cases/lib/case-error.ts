import { caseErrorSchema, type CaseErrorCode } from "@/features/cases/types/case"

export const caseHttpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_REFERENCE: 400,
  INVALID_DATE: 400,
  INVALID_STATUS: 409,
  CLIENT_ENDED: 409,
  OPEN_TASKS: 409,
  FAILED: 500,
} as const satisfies Record<CaseErrorCode, number>

/** Thrown by the services, answered as `{ code }` by the API. */
export class CaseError extends Error {
  constructor(readonly code: CaseErrorCode) {
    super(code)
  }
}

const fallback = "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."

const messages: Record<CaseErrorCode, string> = {
  UNAUTHORIZED: "Bitte melden Sie sich erneut an.",
  FORBIDDEN: "Dafür fehlt Ihnen die Berechtigung.",
  NOT_FOUND: "Dieser Eintrag existiert nicht mehr. Bitte laden Sie die Seite neu.",
  INVALID_REFERENCE:
    "Der ausgewählte Mandant oder die zuständige Person ist nicht mehr verfügbar.",
  INVALID_DATE: "Das Datum darf nicht in der Zukunft liegen.",
  INVALID_STATUS: "Die Akte hat diesen Status bereits. Bitte laden Sie die Seite neu.",
  CLIENT_ENDED:
    "Das Mandat ist beendet. Bitte nehmen Sie es beim Mandanten zuerst wieder auf.",
  OPEN_TASKS:
    "In dieser Akte sind noch Fristen, Termine oder Aufgaben offen. Bitte erledigen oder streichen Sie sie zuerst.",
  FAILED: fallback,
}

/** A failed request with a German message for the user. */
export class CaseRequestError extends Error {
  constructor(value: unknown) {
    const parsed = caseErrorSchema.safeParse(value)
    super(parsed.success ? messages[parsed.data.code] : fallback)
    this.name = "CaseRequestError"
  }
}

/** Turns Eden's `{ data, error }` into a value or a thrown error. */
export async function unwrapCase<T>(
  request: Promise<{ data: T | null; error: { value: unknown } | null }>
) {
  const { data, error } = await request
  if (error) throw new CaseRequestError(error.value)
  return data as T
}

export function getCaseErrorMessage(error: unknown) {
  return error instanceof CaseRequestError ? error.message : fallback
}
