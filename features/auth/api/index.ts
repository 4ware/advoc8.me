import { Elysia } from "elysia"
import { getAuth, type Auth } from "@/features/auth/lib/auth"

/**
 * Serves Better Auth under `/api/auth/*`. The browser talks to it through
 * `authClient`, not Eden: Better Auth brings its own typed client.
 */
export const createAuthApi = (resolveAuth: () => Pick<Auth, "handler">) =>
  new Elysia({ name: "auth" }).all(
    "/auth/*",
    ({ request }) => resolveAuth().handler(request),
    // Better Auth reads the request body itself. Hidden from the OpenAPI
    // document, where a catch-all route would say nothing useful.
    { parse: "none", detail: { hide: true } }
  )

export const authApi = createAuthApi(getAuth)
