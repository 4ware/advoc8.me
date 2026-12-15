import { Elysia } from "elysia"
import { z } from "zod"
import { getAuth, type Auth } from "@/features/auth/lib/auth"
import {
  findPendingInvitation,
  findTeamManager,
  getTeam,
  removeMember,
  updateMember,
} from "@/features/team/lib/team-service"
import {
  inviteMemberSchema,
  teamErrorSchema,
  teamSchema,
  updateMemberSchema,
  type InviteMemberValues,
  type TeamErrorCode,
} from "@/features/team/types/team"
import { getDb, type Database } from "@/lib/db"

const httpStatus = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  OWNER_PROTECTED: 403,
  OWN_ACCOUNT: 403,
  NOT_FOUND: 404,
  ALREADY_MEMBER: 409,
  ALREADY_INVITED: 409,
  INVITATION_LIMIT: 409,
  FAILED: 500,
} as const satisfies Record<TeamErrorCode, number>

class TeamApiError extends Error {
  constructor(readonly code: TeamErrorCode) {
    super(code)
  }
}

function assertDone(code: TeamErrorCode | null) {
  if (code) throw new TeamApiError(code)
  return { ok: true as const }
}

const invitationErrors: Record<string, TeamErrorCode> = {
  USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: "ALREADY_MEMBER",
  USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION: "ALREADY_INVITED",
  INVITATION_LIMIT_REACHED: "INVITATION_LIMIT",
  INVITATION_NOT_FOUND: "NOT_FOUND",
}

const betterAuthErrorSchema = z.object({ body: z.object({ code: z.string() }) })

/** Runs a Better Auth call and translates the errors we know. */
async function callAuth<T>(call: Promise<T>) {
  try {
    return await call
  } catch (error) {
    const parsed = betterAuthErrorSchema.safeParse(error)
    const code = parsed.success ? invitationErrors[parsed.data.body.code] : undefined
    throw code ? new TeamApiError(code) : error
  }
}

const okSchema = z.object({ ok: z.literal(true) })
const idParams = z.object({ id: z.string() })
const errors = {
  401: teamErrorSchema,
  403: teamErrorSchema,
  404: teamErrorSchema,
  409: teamErrorSchema,
  500: teamErrorSchema,
}
const tags = ["Team"]

/** The team of the active Kanzlei. Owners and admins only. */
export const createTeamApi = (resolveDeps: () => { auth: Auth; db: Database }) =>
  new Elysia({ name: "team", prefix: "/team" })
    .onError(({ error, status }) => {
      if (error instanceof TeamApiError) {
        return status(httpStatus[error.code], { code: error.code })
      }
    })
    .resolve(async ({ request: { headers } }) => {
      const { auth, db } = resolveDeps()
      const session = await auth.api.getSession({ headers })
      if (!session) throw new TeamApiError("UNAUTHORIZED")
      const manager = await findTeamManager(
        db,
        session.user.id,
        session.session.activeOrganizationId
      )
      if (!manager) throw new TeamApiError("FORBIDDEN")

      const invite = ({ email, position, isAdmin }: InviteMemberValues, resend = false) =>
        callAuth(
          auth.api.createInvitation({
            headers,
            body: {
              organizationId: manager.organizationId,
              email,
              position,
              role: isAdmin ? "admin" : "member",
              resend,
            },
          })
        )
      const cancel = (invitationId: string) =>
        callAuth(auth.api.cancelInvitation({ headers, body: { invitationId } }))

      return { db, manager, invite, cancel }
    })
    // `async` matters: bundled by Next, Elysia only awaits handlers marked so.
    .get("/", async ({ db, manager }) => getTeam(db, manager), {
      response: { ...errors, 200: teamSchema },
      detail: { summary: "List members and pending invitations", tags },
    })
    .patch(
      "/members/:id",
      async ({ db, manager, params, body }) =>
        assertDone(await updateMember(db, manager, params.id, body)),
      {
        params: idParams,
        body: updateMemberSchema,
        response: { ...errors, 200: okSchema },
        detail: { summary: "Change a member's position and admin rights", tags },
      }
    )
    .delete(
      "/members/:id",
      async ({ db, manager, params }) =>
        assertDone(await removeMember(db, manager, params.id)),
      {
        params: idParams,
        response: { ...errors, 200: okSchema },
        detail: { summary: "Remove a member from the Kanzlei", tags },
      }
    )
    .post(
      "/invitations",
      async ({ invite, body }) => {
        await invite(body)
        return assertDone(null)
      },
      {
        body: inviteMemberSchema,
        response: { ...errors, 200: okSchema },
        detail: { summary: "Invite a member by email", tags },
      }
    )
    .post(
      "/invitations/:id/resend",
      async ({ db, manager, invite, cancel, params }) => {
        const invitation = await findPendingInvitation(db, manager, params.id)
        if (!invitation) throw new TeamApiError("NOT_FOUND")
        const { email, position, role } = invitation
        // Better Auth extends valid invitations, expired ones are replaced.
        await invite({ email, position, isAdmin: role === "admin" }, true)
        if (invitation.expiresAt < new Date()) await cancel(invitation.id)
        return assertDone(null)
      },
      {
        params: idParams,
        response: { ...errors, 200: okSchema },
        detail: { summary: "Send an invitation again and extend it", tags },
      }
    )
    .delete(
      "/invitations/:id",
      async ({ db, manager, cancel, params }) => {
        const invitation = await findPendingInvitation(db, manager, params.id)
        if (!invitation) throw new TeamApiError("NOT_FOUND")
        await cancel(invitation.id)
        return assertDone(null)
      },
      {
        params: idParams,
        response: { ...errors, 200: okSchema },
        detail: { summary: "Withdraw an invitation", tags },
      }
    )

export const teamApi = createTeamApi(() => ({ auth: getAuth(), db: getDb() }))
