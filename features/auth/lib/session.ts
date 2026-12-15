import { cache } from "react"
import { getSessionCookie } from "better-auth/cookies"
import { headers } from "next/headers"
import { getAuth } from "@/features/auth/lib/auth"

/**
 * The current session in server components, or null. Visitors without a session
 * cookie are answered without touching the database.
 */
export const getSession = cache(async () => {
  const requestHeaders = await headers()
  if (!getSessionCookie(requestHeaders)) return null
  return getAuth().api.getSession({ headers: requestHeaders })
})
