import { eq } from "drizzle-orm"
import { Elysia } from "elysia"
import { z } from "zod"
import { getAuth, type Auth } from "@/features/auth/lib/auth"
import { findStaff } from "@/features/clients/lib/client-access"
import {
  OrganizationError,
  organizationHttpStatus,
} from "@/features/organization/lib/organization-error"
import {
  organizationErrorSchema,
  organizationInputSchema,
} from "@/features/organization/types/organization"
import { getDb, type Database } from "@/lib/db"
import { organization } from "@/lib/db/schema"

/** The Kanzlei itself, for its owners and admins. */
export const createOrganizationApi = (resolveDeps: () => { auth: Auth; db: Database }) =>
  new Elysia({ name: "organization", prefix: "/organization" })
    .onError(({ error, status }) => {
      if (error instanceof OrganizationError) {
        return status(organizationHttpStatus[error.code], { code: error.code })
      }
    })
    .patch(
      "/",
      async ({ request: { headers }, body: { name } }) => {
        const { auth, db } = resolveDeps()
        const session = await auth.api.getSession({ headers })
        if (!session) throw new OrganizationError("UNAUTHORIZED")
        const staff = await findStaff(db, session.user.id, session.session.activeOrganizationId)
        if (!staff?.canManage) throw new OrganizationError("FORBIDDEN")
        await db
          .update(organization)
          .set({ name })
          .where(eq(organization.id, staff.organizationId))
        return { ok: true as const }
      },
      {
        body: organizationInputSchema,
        response: {
          200: z.object({ ok: z.literal(true) }),
          401: organizationErrorSchema,
          403: organizationErrorSchema,
          500: organizationErrorSchema,
        },
        detail: { summary: "Rename the Kanzlei (owners and admins)", tags: ["Organization"] },
      }
    )

export const organizationApi = createOrganizationApi(() => ({ auth: getAuth(), db: getDb() }))
