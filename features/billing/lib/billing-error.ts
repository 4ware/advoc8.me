import { billingErrorSchema, type BillingErrorCode } from "@/features/billing/types/billing"

export const billingHttpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_DATE: 400,
  CASE_CLOSED: 409,
  HAS_CASE: 409,
  NO_TIMER: 409,
  RATE_MISSING: 409,
  BILLED: 409,
  TIMES_CHANGED: 409,
  INTERIM_NOT_HOURLY: 409,
  NOT_A_DRAFT: 409,
  NOT_ISSUED: 409,
  SETTINGS_MISSING: 409,
  ADDRESS_MISSING: 409,
  PERIOD_MISSING: 400,
  EMPTY: 400,
  CHANGED: 409,
  HAS_PAYMENTS: 409,
  SETTLED: 409,
  REFUND_TOO_HIGH: 409,
  FAILED: 500,
} as const satisfies Record<BillingErrorCode, number>

/** Thrown by the services, answered as `{ code }` by the API. */
export class BillingError extends Error {
  constructor(readonly code: BillingErrorCode) {
    super(code)
  }
}

const fallback = "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."

const messages: Record<BillingErrorCode, string> = {
  UNAUTHORIZED: "Bitte melden Sie sich erneut an.",
  FORBIDDEN: "Dafür fehlt Ihnen die Berechtigung.",
  NOT_FOUND: "Dieser Eintrag existiert nicht mehr. Bitte laden Sie die Seite neu.",
  INVALID_DATE: "Das Datum darf nicht in der Zukunft liegen.",
  CASE_CLOSED: "Die Akte ist abgeschlossen. Bitte nehmen Sie sie zuerst wieder auf.",
  HAS_CASE: "Diese Zeit gehört schon zu einer anderen Akte.",
  NO_TIMER: "Für diese Akte läuft kein Timer mehr. Bitte laden Sie die Seite neu.",
  RATE_MISSING:
    "Es fehlt ein Stundensatz. Bitte hinterlegen Sie ihn in der Akte, beim Mandanten oder für die ganze Kanzlei.",
  BILLED: "Diese Zeit steht schon in einer Rechnung oder einem Entwurf.",
  TIMES_CHANGED: "Die Zeiten haben sich inzwischen geändert. Bitte laden Sie die Seite neu.",
  INTERIM_NOT_HOURLY: "Zwischenrechnungen gibt es nur bei Abrechnung nach Stundensatz.",
  NOT_A_DRAFT: "Die Rechnung ist schon gestellt und lässt sich nicht mehr ändern.",
  NOT_ISSUED: "Das geht nur bei einer gestellten Rechnung, die nicht storniert ist.",
  SETTINGS_MISSING: "Bitte ergänzen Sie zuerst die Rechnungsangaben Ihrer Kanzlei.",
  ADDRESS_MISSING: "Beim Mandanten fehlt die vollständige Anschrift. Sie ist auf Rechnungen Pflicht.",
  PERIOD_MISSING: "Bitte geben Sie den Leistungszeitraum an. Er darf nicht vor seinem Beginn enden.",
  EMPTY: "Die Rechnung enthält noch keinen Betrag.",
  CHANGED: "Der Betrag hat sich inzwischen geändert. Bitte prüfen Sie ihn erneut.",
  HAS_PAYMENTS:
    "Auf diese Rechnung sind Zahlungen gebucht. Bitte stornieren Sie zuerst die Zahlungen und buchen Sie sie danach auf die neue Rechnung.",
  SETTLED:
    "Dieser Vorschuss ist schon in einer Schlussrechnung verrechnet. Bitte buchen Sie dort.",
  REFUND_TOO_HIGH: "Es lässt sich nicht mehr erstatten, als eingegangen ist.",
  FAILED: fallback,
}

/** A failed request with a German message for the user. */
export class BillingRequestError extends Error {
  constructor(value: unknown) {
    const parsed = billingErrorSchema.safeParse(value)
    super(parsed.success ? messages[parsed.data.code] : fallback)
    this.name = "BillingRequestError"
  }
}

/** Turns Eden's `{ data, error }` into a value or a thrown error. */
export async function unwrapBilling<T>(
  request: Promise<{ data: T | null; error: { value: unknown } | null }>
) {
  const { data, error } = await request
  if (error) throw new BillingRequestError(error.value)
  return data as T
}

export function getBillingErrorMessage(error: unknown) {
  return error instanceof BillingRequestError ? error.message : fallback
}
