import { Elysia } from 'elysia'
import { z } from 'zod'
import { aiApi } from '@/features/ai/api'
import { authApi } from '@/features/auth/api'
import { billingApi } from '@/features/billing/api'
import { caseApi } from '@/features/cases/api'
import { clientApi } from '@/features/clients/api'
import { controllingApi } from '@/features/controlling/api'
import { documentApi, templateApi } from '@/features/documents/api'
import { intakeApi } from '@/features/intake/api'
import { organizationApi } from '@/features/organization/api'
import { portalApi } from '@/features/portal/api'
import { reminderApi, taskApi } from '@/features/tasks/api'
import { teamApi } from '@/features/team/api'
import { versionApi } from '@/features/versions/api'
import { workflowApi } from '@/features/workflows/api'
import { createOpenApi } from '@/lib/openapi'

/**
 * Central API server.
 *
 * Every feature registers its routes as an Elysia plugin from
 * `features/<feature-name>/api/index.ts` and is mounted here with `.use()`.
 * This instance is served through the catch-all handler in
 * `app/api/[[...slugs]]/route.ts`.
 *
 * # Types & validation: zod (project convention)
 *
 * - Define schemas in `features/<feature-name>/types/` (or `lib/` for ones
 *   shared across features) and derive static types with
 *   `z.infer<typeof Schema>` — never hand-write duplicate interfaces.
 * - Pass schemas directly to Elysia routes (`body`, `query`, `params`,
 *   `response`): Elysia supports Standard Schema, so runtime validation and
 *   Eden type inference for the frontend both work out of the box.
 */

/** Response shape of `GET /api/health`. */
export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  uptime: z.number(),
})

export type HealthResponse = z.infer<typeof healthResponseSchema>

const app = new Elysia({ prefix: '/api' })
  .use(createOpenApi())
  // Feature plugins go here.
  .use(authApi)
  .use(teamApi)
  .use(clientApi)
  .use(caseApi)
  .use(intakeApi)
  .use(portalApi)
  .use(documentApi)
  .use(templateApi)
  .use(taskApi)
  .use(reminderApi)
  .use(billingApi)
  .use(organizationApi)
  .use(versionApi)
  .use(controllingApi)
  .use(aiApi)
  .use(workflowApi)
  .get(
    '/health',
    (): HealthResponse => ({
      status: 'ok',
      uptime: process.uptime(),
    }),
    {
      response: healthResponseSchema,
      detail: { summary: 'Health check', tags: ['System'] },
    },
  )

export type App = typeof app

export { app }
