import { clientErrorSchema, type ClientErrorCode } from "@/features/clients/types/client"

export const clientHttpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  PROTECTED_ENTRY: 403,
  NOT_FOUND: 404,
  INVITATION_INVALID: 400,
  INVALID_DATE: 400,
  INVALID_REFERENCE: 400,
  CONFLICT_OPEN: 409,
  INVALID_STATUS: 409,
  RETENTION_PERIOD: 409,
  OPEN_DEADLINES: 409,
  OPEN_CASES: 409,
  RETAINED_INVOICES: 409,
  ALREADY_INVITED: 409,
  NO_PORTAL_ACCESS: 409,
  FAILED: 500,
} as const satisfies Record<ClientErrorCode, number>

/** Thrown by the services, answered as `{ code }` by the API. */
export class ClientError extends Error {
  constructor(readonly code: ClientErrorCode) {
    super(code)
  }
}

const fallback = "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."

const messages: Record<ClientErrorCode, string> = {
  UNAUTHORIZED: "Bitte melden Sie sich erneut an.",
  FORBIDDEN: "Dafür fehlt Ihnen die Berechtigung.",
  NOT_FOUND: "Dieser Eintrag existiert nicht mehr. Bitte laden Sie die Seite neu.",
  CONFLICT_OPEN: "Bitte schließen Sie zuerst die Konfliktprüfung ohne Konflikt ab.",
  INVALID_STATUS: "Dieser Statuswechsel ist nicht möglich.",
  INVALID_DATE: "Das Datum darf nicht in der Zukunft liegen.",
  INVALID_REFERENCE: "Die ausgewählte Person gibt es nicht mehr. Bitte wählen Sie erneut.",
  RETENTION_PERIOD:
    "Dieser Mandant kann noch nicht gelöscht werden: Die Aufbewahrungsfrist läuft oder das Mandat ist nicht beendet.",
  OPEN_DEADLINES:
    "Für diesen Mandanten sind noch Fristen offen. Bitte erledigen oder streichen Sie sie zuerst.",
  OPEN_CASES:
    "Dieser Mandant hat noch laufende oder ruhende Akten. Bitte schließen Sie sie zuerst ab.",
  RETAINED_INVOICES:
    "Für diesen Mandanten gibt es Rechnungen, die noch aufbewahrt werden müssen (§ 14b UStG).",
  ALREADY_INVITED: "Diese Adresse ist bereits eingeladen.",
  NO_PORTAL_ACCESS: "Dieser Mandant nutzt das Portal noch nicht.",
  PROTECTED_ENTRY: "Dieser Eintrag kann nicht gelöscht werden.",
  INVITATION_INVALID: "Diese Einladung ist ungültig oder abgelaufen.",
  FAILED: fallback,
}

/** A failed request with a German message for the user. */
export class ClientRequestError extends Error {
  constructor(value: unknown) {
    const parsed = clientErrorSchema.safeParse(value)
    super(parsed.success ? messages[parsed.data.code] : fallback)
    this.name = "ClientRequestError"
  }
}

/** Turns Eden's `{ data, error }` into a value or a thrown error. */
export async function unwrapClient<T>(
  request: Promise<{ data: T | null; error: { value: unknown } | null }>
) {
  const { data, error } = await request
  if (error) throw new ClientRequestError(error.value)
  return data as T
}

export function getClientErrorMessage(error: unknown) {
  return error instanceof ClientRequestError ? error.message : fallback
}
