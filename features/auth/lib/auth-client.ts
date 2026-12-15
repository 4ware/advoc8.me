import { organizationClient } from "better-auth/client/plugins"
import { createAuthClient } from "better-auth/react"

/** Better Auth's typed browser client. Use it through the hooks in `hooks/`. */
export const authClient = createAuthClient({
  plugins: [organizationClient()],
  // Better Auth keeps the `fetch` it finds at import; look it up per request
  // instead, so tests can replace it.
  fetchOptions: { customFetchImpl: (input, init) => fetch(input, init) },
})
