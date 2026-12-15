import { Elysia } from "elysia"
import { getAuth, type Auth } from "@/features/auth/lib/auth"
import { findStaff } from "@/features/clients/lib/client-access"
import { VersionError, versionHttpStatus } from "@/features/versions/lib/version-error"
import { listVersions } from "@/features/versions/lib/version-service"
import {
  versionErrorSchema,
  versionListSchema,
  versionQuerySchema,
} from "@/features/versions/types/version"
import { getDb, type Database } from "@/lib/db"

/** Changes to clients, cases, documents and tasks, for all members of the Kanzlei. */
export const createVersionApi = (resolveDeps: () => { auth: Auth; db: Database }) =>
  new Elysia({ name: "versions", prefix: "/versions" })
    .onError(({ error, status }) => {
      if (error instanceof VersionError) {
        return status(versionHttpStatus[error.code], { code: error.code })
      }
    })
    .get(
      "/",
      async ({ request: { headers }, query }) => {
        const { auth, db } = resolveDeps()
        const session = await auth.api.getSession({ headers })
        if (!session) throw new VersionError("UNAUTHORIZED")
        const staff = await findStaff(db, session.user.id, session.session.activeOrganizationId)
        if (!staff) throw new VersionError("FORBIDDEN")
        return listVersions(db, staff, query)
      },
      {
        query: versionQuerySchema,
        response: { 200: versionListSchema, 401: versionErrorSchema, 403: versionErrorSchema },
        detail: {
          summary: "List versions with the values before and after each change",
          tags: ["Versions"],
        },
      }
    )

export const versionApi = createVersionApi(() => ({ auth: getAuth(), db: getDb() }))
