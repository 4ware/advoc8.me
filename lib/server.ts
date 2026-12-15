import { Elysia } from 'elysia'

/**
 * Central API server.
 *
 * Every feature registers its routes as an Elysia plugin from
 * `features/<feature-name>/api/index.ts` and is mounted here with `.use()`.
 * This instance is served through the catch-all handler in
 * `app/api/[[...slugs]]/route.ts`.
 */
const app = new Elysia({ prefix: '/api' })
  // Feature plugins go here, e.g. `.use(postsApi)`.
  .get('/health', () => ({ status: 'ok' }))

export type App = typeof app

export { app }
