import { aiErrorSchema, type AiErrorCode } from "@/features/ai/types/ai"
import { taskErrorMessages } from "@/features/tasks/lib/task-error"
import type { TaskErrorCode } from "@/features/tasks/types/task"

export const aiHttpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  DISABLED: 403,
  NOT_FOUND: 404,
  INVALID_REFERENCE: 400,
  NO_TEXT: 409,
  TEXT_NOT_READ: 409,
  VERSION_CHANGED: 409,
  ALREADY_DECIDED: 409,
  LIMIT_REACHED: 429,
  FAILED: 500,
  NOT_CONFIGURED: 503,
  SERVICE_UNAVAILABLE: 503,
} as const satisfies Record<AiErrorCode, number>

/** Thrown by the services, answered as `{ code }` by the API. */
export class AiError extends Error {
  constructor(readonly code: AiErrorCode) {
    super(code)
  }
}

const fallback = "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."

const messages: Record<AiErrorCode | TaskErrorCode, string> = {
  ...taskErrorMessages,
  UNAUTHORIZED: "Bitte melden Sie sich erneut an.",
  FORBIDDEN: "Dafür fehlt Ihnen die Berechtigung.",
  NOT_FOUND: "Das existiert nicht mehr. Bitte laden Sie die Seite neu.",
  INVALID_REFERENCE:
    "Der ausgewählte Mandant, die Akte, das Dokument oder die Person ist nicht mehr verfügbar.",
  NOT_CONFIGURED: "Die KI ist auf diesem Server noch nicht eingerichtet.",
  DISABLED: "Die KI ist für Ihre Kanzlei ausgeschaltet.",
  LIMIT_REACHED: "Die KI-Anfragen Ihrer Kanzlei sind für heute aufgebraucht.",
  TEXT_NOT_READ: "Der Text dieses Dokuments wurde noch nicht gelesen.",
  NO_TEXT: "In diesem Dokument wurde kein Text gefunden.",
  VERSION_CHANGED: "Es gibt inzwischen eine neue Version. Bitte werten Sie diese aus.",
  ALREADY_DECIDED: "Über diesen Vorschlag wurde schon entschieden.",
  SERVICE_UNAVAILABLE:
    "Der KI-Dienst ist gerade nicht erreichbar. Bitte versuchen Sie es später erneut.",
  FAILED: fallback,
}

/** A failed request with a German message for the user. */
export class AiRequestError extends Error {
  constructor(value: unknown) {
    const parsed = aiErrorSchema.safeParse(value)
    super(parsed.success ? messages[parsed.data.code] : fallback)
    this.name = "AiRequestError"
  }
}

/** Turns Eden's `{ data, error }` into a value or a thrown error. */
export async function unwrapAi<T>(
  request: Promise<{ data: T | null; error: { value: unknown } | null }>
) {
  const { data, error } = await request
  if (error) throw new AiRequestError(error.value)
  return data as T
}

export const getAiErrorMessage = (error: unknown) =>
  error instanceof AiRequestError ? error.message : fallback
