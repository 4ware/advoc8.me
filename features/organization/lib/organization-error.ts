import {
  organizationErrorSchema,
  type OrganizationErrorCode,
} from "@/features/organization/types/organization"

export const organizationHttpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  FAILED: 500,
} as const satisfies Record<OrganizationErrorCode, number>

/** Thrown on the server, answered as `{ code }` by the API. */
export class OrganizationError extends Error {
  constructor(readonly code: OrganizationErrorCode) {
    super(code)
  }
}

const fallback = "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."

const messages: Record<OrganizationErrorCode, string> = {
  UNAUTHORIZED: "Bitte melden Sie sich erneut an.",
  FORBIDDEN: "Nur Inhaber und Administration können die Kanzlei bearbeiten.",
  FAILED: fallback,
}

/** A failed request with a German message for the user. */
export class OrganizationRequestError extends Error {
  constructor(value: unknown) {
    const parsed = organizationErrorSchema.safeParse(value)
    super(parsed.success ? messages[parsed.data.code] : fallback)
    this.name = "OrganizationRequestError"
  }
}

export const getOrganizationErrorMessage = (error: unknown) =>
  error instanceof OrganizationRequestError ? error.message : fallback
