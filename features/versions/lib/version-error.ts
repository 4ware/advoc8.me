import { versionErrorSchema, type VersionErrorCode } from "@/features/versions/types/version"

export const versionHttpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
} as const satisfies Record<VersionErrorCode, number>

/** Thrown on the server, answered as `{ code }` by the API. */
export class VersionError extends Error {
  constructor(readonly code: VersionErrorCode) {
    super(code)
  }
}

const messages: Record<VersionErrorCode, string> = {
  UNAUTHORIZED: "Bitte melden Sie sich erneut an.",
  FORBIDDEN: "Dafür fehlt Ihnen die Berechtigung.",
}

/** A German message for a failed request. */
export function getVersionErrorMessage(value: unknown) {
  const parsed = versionErrorSchema.safeParse(value)
  return parsed.success
    ? messages[parsed.data.code]
    : "Die Änderungen konnten nicht geladen werden. Bitte versuchen Sie es erneut."
}
