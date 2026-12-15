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
    // Better Auth reads the request body itself.
    { parse: "none" }
  )

export const authApi = createAuthApi(getAuth)
