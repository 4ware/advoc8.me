import { teamErrorSchema, type TeamErrorCode } from "@/features/team/types/team"

const fallback = "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."

const messages: Record<TeamErrorCode, string> = {
  UNAUTHORIZED: "Bitte melden Sie sich erneut an.",
  FORBIDDEN: "Nur Inhaber und Admins können das Team verwalten.",
  NOT_FOUND: "Dieser Eintrag existiert nicht mehr. Bitte laden Sie die Seite neu.",
  ALREADY_MEMBER: "Diese Person gehört bereits zu Ihrem Team.",
  ALREADY_INVITED: "Diese Person ist bereits eingeladen.",
  INVITATION_LIMIT: "Es sind zu viele Einladungen offen. Bitte ziehen Sie zuerst eine zurück.",
  OWNER_PROTECTED: "Das Konto des Inhabers kann nicht geändert werden.",
  OWN_ACCOUNT: "Sie können sich nicht selbst entfernen oder Ihre Admin-Rechte abgeben.",
  FAILED: fallback,
}

/** A failed team request with a German message for the user. */
export class TeamRequestError extends Error {
  constructor(value: unknown) {
    const parsed = teamErrorSchema.safeParse(value)
    super(parsed.success ? messages[parsed.data.code] : fallback)
    this.name = "TeamRequestError"
  }
}

/** Turns Eden's `{ data, error }` into a value or a thrown error. */
export async function unwrapTeam<T>(
  request: Promise<{ data: T | null; error: { value: unknown } | null }>
) {
  const { data, error } = await request
  if (error) throw new TeamRequestError(error.value)
  return data as T
}

export function getTeamErrorMessage(error: unknown) {
  return error instanceof TeamRequestError ? error.message : fallback
}
