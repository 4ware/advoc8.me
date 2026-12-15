import { controllingErrorSchema, type ControllingErrorCode } from "@/features/controlling/types/controlling"

export const controllingHttpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
} as const satisfies Record<ControllingErrorCode, number>

/** Thrown on the server, answered as `{ code }` by the API. */
export class ControllingError extends Error {
  constructor(readonly code: ControllingErrorCode) {
    super(code)
  }
}

const fallback = "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."
const messages: Record<ControllingErrorCode, string> = {
  UNAUTHORIZED: "Bitte melden Sie sich erneut an.",
  FORBIDDEN: "Das Controlling sehen nur Inhaber und Administration.",
  NOT_FOUND: "Diese Person gehört nicht mehr zum Team. Bitte laden Sie die Seite neu.",
}

/** A failed request with a German message for the user. */
export class ControllingRequestError extends Error {
  constructor(value: unknown) {
    const parsed = controllingErrorSchema.safeParse(value)
    super(parsed.success ? messages[parsed.data.code] : fallback)
  }
}

/** Turns Eden's `{ data, error }` into a value or a thrown error. */
export async function unwrapControlling<T>(
  request: Promise<{ data: T | null; error: { value: unknown } | null }>
) {
  const { data, error } = await request
  if (error) throw new ControllingRequestError(error.value)
  return data as T
}

export const getControllingErrorMessage = (error: unknown) =>
  error instanceof ControllingRequestError ? error.message : fallback
