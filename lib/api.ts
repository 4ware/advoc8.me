import { treaty } from '@elysiajs/eden'
import type { App } from '@/lib/server'

/**
 * Typed API client (Eden Treaty).
 *
 * Type-only import of `App` keeps the server code out of the client bundle.
 * Use this with TanStack Query hooks — never call `fetch` directly.
 */
export const api = treaty<App>(
  typeof window === 'undefined'
    ? (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000')
    : window.location.origin,
  // Otherwise user text that looks like a date arrives as a `Date`.
  { parseDate: false }
)
