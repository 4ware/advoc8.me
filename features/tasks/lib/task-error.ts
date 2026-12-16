import { taskErrorSchema, type TaskErrorCode } from "@/features/tasks/types/task"

export const taskHttpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  SELF_VERIFICATION: 403,
  NOT_FOUND: 404,
  INVALID_REFERENCE: 400,
  NOTE_REQUIRED: 400,
  INVALID_STATUS: 409,
  DATE_CHANGED: 409,
  CASE_CLOSED: 409,
  FAILED: 500,
} as const satisfies Record<TaskErrorCode, number>

/** Thrown by the services, answered as `{ code }` by the API. */
export class TaskError extends Error {
  constructor(readonly code: TaskErrorCode) {
    super(code)
  }
}

const fallback = "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."

export const taskErrorMessages: Record<TaskErrorCode, string> = {
  UNAUTHORIZED: "Bitte melden Sie sich erneut an.",
  FORBIDDEN: "Dafür fehlt Ihnen die Berechtigung.",
  NOT_FOUND: "Dieser Eintrag existiert nicht mehr. Bitte laden Sie die Seite neu.",
  INVALID_REFERENCE: "Der ausgewählte Mandant, die Akte oder die Person ist nicht mehr verfügbar.",
  INVALID_STATUS: "Das ist nicht mehr möglich, weil sich der Eintrag geändert hat.",
  NOTE_REQUIRED: "Bitte geben Sie eine Begründung ein.",
  SELF_VERIFICATION: "Eine andere Person muss die Frist prüfen als die, die sie eingetragen hat.",
  DATE_CHANGED: "Das Datum wurde inzwischen geändert. Bitte prüfen Sie die Frist erneut.",
  CASE_CLOSED: "Die Akte ist abgeschlossen. Bitte nehmen Sie sie zuerst wieder auf.",
  FAILED: fallback,
}

/** A failed request with a German message for the user. */
export class TaskRequestError extends Error {
  constructor(value: unknown) {
    const parsed = taskErrorSchema.safeParse(value)
    super(parsed.success ? taskErrorMessages[parsed.data.code] : fallback)
    this.name = "TaskRequestError"
  }
}

/** Turns Eden's `{ data, error }` into a value or a thrown error. */
export async function unwrapTask<T>(
  request: Promise<{ data: T | null; error: { value: unknown } | null }>
) {
  const { data, error } = await request
  if (error) throw new TaskRequestError(error.value)
  return data as T
}

export function getTaskErrorMessage(error: unknown) {
  return error instanceof TaskRequestError ? error.message : fallback
}
