import { Elysia } from "elysia"
import { z } from "zod"
import { getAuth, type Auth } from "@/features/auth/lib/auth"
import { findStaff } from "@/features/clients/lib/client-access"
import { WorkflowError, workflowHttpStatus } from "@/features/workflows/lib/workflow-error"
import {
  createWorkflow,
  deleteWorkflow,
  listWorkflows,
  updateWorkflow,
} from "@/features/workflows/lib/workflow-service"
import {
  workflowErrorSchema,
  workflowInputSchema,
  workflowListSchema,
} from "@/features/workflows/types/workflow"
import { getDb, type Database } from "@/lib/db"

const errors = {
  400: workflowErrorSchema,
  401: workflowErrorSchema,
  403: workflowErrorSchema,
  404: workflowErrorSchema,
}
const idParams = z.object({ id: z.string() })
const okSchema = z.object({ ok: z.literal(true) })
const ok = { ...errors, 200: okSchema }
const detail = (summary: string) => ({ summary, tags: ["Workflows"] })

async function done(work: Promise<unknown>) {
  await work
  return { ok: true as const }
}

/** Everyone in the Kanzlei sees the workflows, owners and admins change them. */
export const createWorkflowApi = (resolveDeps: () => { auth: Auth; db: Database }) =>
  new Elysia({ name: "workflows", prefix: "/workflows" })
    .onError(({ error, status }) => {
      if (error instanceof WorkflowError) {
        return status(workflowHttpStatus[error.code], { code: error.code })
      }
    })
    .resolve(async ({ request: { headers } }) => {
      const { auth, db } = resolveDeps()
      const session = await auth.api.getSession({ headers })
      if (!session) throw new WorkflowError("UNAUTHORIZED")
      const staff = await findStaff(db, session.user.id, session.session.activeOrganizationId)
      if (!staff) throw new WorkflowError("FORBIDDEN")
      return { db, staff }
    })
    .get("/", async ({ db, staff }) => listWorkflows(db, staff), {
      response: { ...errors, 200: workflowListSchema },
      detail: detail("List the workflows and how often they ran"),
    })
    .post("/", async ({ db, staff, body }) => createWorkflow(db, staff, body), {
      body: workflowInputSchema,
      response: { ...errors, 200: idParams },
      detail: detail("Add a workflow (owners and admins)"),
    })
    .put(
      "/:id",
      async ({ db, staff, params, body }) => done(updateWorkflow(db, staff, params.id, body)),
      {
        params: idParams,
        body: workflowInputSchema,
        response: ok,
        detail: detail("Change a workflow (owners and admins)"),
      }
    )
    .delete("/:id", async ({ db, staff, params }) => done(deleteWorkflow(db, staff, params.id)), {
      params: idParams,
      response: ok,
      detail: detail("Delete a workflow, not the tasks it has created (owners and admins)"),
    })

export const workflowApi = createWorkflowApi(() => ({ auth: getAuth(), db: getDb() }))
