import { openapi } from '@elysiajs/openapi'
import { z } from 'zod'

/**
 * API reference at `/api/openapi`, raw document at `/api/openapi/json`.
 * Routes appear automatically, documented by their zod schemas and `detail`.
 * Off in production, where it would describe the whole API to everyone.
 */
export const createOpenApi = (enabled = process.env.NODE_ENV !== 'production') =>
  openapi({
    enabled,
    documentation: {
      info: { title: 'advoc8.me API', version: '1.0.0' },
    },
    mapJsonSchema: {
      // Files have no JSON schema.
      zod: (schema: z.ZodType) => z.toJSONSchema(schema, { unrepresentable: 'any' }),
    },
  })
