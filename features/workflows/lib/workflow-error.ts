import { workflowErrorSchema, type WorkflowErrorCode } from "@/features/workflows/types/workflow"

export const workflowHttpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  INVALID_REFERENCE: 400,
  FAILED: 500,
} as const satisfies Record<WorkflowErrorCode, number>

/** Thrown by the services, answered as `{ code }` by the API. */
export class WorkflowError extends Error {
  constructor(readonly code: WorkflowErrorCode) {
    super(code)
  }
}

const fallback = "Das hat leider nicht geklappt. Bitte versuchen Sie es erneut."

const messages: Record<WorkflowErrorCode, string> = {
  UNAUTHORIZED: "Bitte melden Sie sich erneut an.",
  FORBIDDEN: "Nur Inhaber und Administration können Workflows ändern.",
  NOT_FOUND: "Dieser Workflow existiert nicht mehr. Bitte laden Sie die Seite neu.",
  INVALID_REFERENCE: "Eine ausgewählte Person gehört nicht mehr zum Team.",
  FAILED: fallback,
}

/** A failed request with a German message for the user. */
export class WorkflowRequestError extends Error {
  constructor(value: unknown) {
    const parsed = workflowErrorSchema.safeParse(value)
    super(parsed.success ? messages[parsed.data.code] : fallback)
    this.name = "WorkflowRequestError"
  }
}

/** Turns Eden's `{ data, error }` into a value or a thrown error. */
export async function unwrapWorkflow<T>(
  request: Promise<{ data: T | null; error: { value: unknown } | null }>
) {
  const { data, error } = await request
  if (error) throw new WorkflowRequestError(error.value)
  return data as T
}

export const getWorkflowErrorMessage = (error: unknown) =>
  error instanceof WorkflowRequestError ? error.message : fallback
