const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-Mail-Adresse oder Passwort ist falsch.",
  EMAIL_NOT_VERIFIED:
    "Bitte bestätigen Sie zuerst Ihre E-Mail-Adresse. Wir haben Ihnen einen neuen Link geschickt.",
  INVALID_TOKEN: "Dieser Link ist ungültig oder abgelaufen. Bitte fordern Sie einen neuen an.",
  INVALID_PASSWORD: "Das aktuelle Passwort ist falsch.",
  INVITATION_NOT_FOUND: "Diese Einladung ist ungültig oder abgelaufen.",
  ALREADY_IN_ORGANIZATION: "Sie gehören bereits zu einer Kanzlei.",
  INVALID_USER_NAME: "Bitte geben Sie Ihren Namen ein.",
  INVALID_ORGANIZATION_NAME: "Bitte geben Sie den Kanzleinamen ein.",
}

const fallback = "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."

/** A failed Better Auth request with a German message for the user. */
export class AuthRequestError extends Error {
  constructor(error: { code?: string; status: number }) {
    super(
      error.status === 429
        ? "Zu viele Versuche. Bitte warten Sie einen Moment."
        : (messages[error.code ?? ""] ?? fallback)
    )
    this.name = "AuthRequestError"
  }
}

type AuthResult<T> = {
  data: T | null
  error: { code?: string; status: number } | null
}

/** Turns Better Auth's `{ data, error }` into a value or a thrown error. */
export async function unwrapAuth<T>(request: Promise<AuthResult<T>>) {
  const { data, error } = await request
  if (error) throw new AuthRequestError(error)
  return data as T
}

export function getErrorMessage(error: unknown) {
  return error instanceof AuthRequestError ? error.message : fallback
}
