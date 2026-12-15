import { getCurrentAdapter } from "@better-auth/core/context"
import { betterAuth, type DBFieldAttribute } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { APIError, createAuthMiddleware } from "better-auth/api"
import { organization } from "better-auth/plugins/organization"
import { eq } from "drizzle-orm"
import { after } from "next/server"
import { z } from "zod"
import {
  LINK_LIFETIME_SECONDS,
  sendChangeEmailConfirmation,
  sendExistingAccountEmail,
  sendResetPasswordEmail,
  sendVerificationEmail,
} from "@/features/auth/lib/auth-emails"
import { createOrganizationSlug } from "@/features/auth/lib/organization-slug"
import {
  organizationNameSchema,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  userNameSchema,
} from "@/features/auth/types/auth"
import { findPortalInvitation } from "@/features/portal/lib/portal-access"
import { isInvitationToken } from "@/features/team/lib/invitation-token"
import {
  INVITATION_LIFETIME_SECONDS,
  invitationUrl,
  sendInvitationEmail,
} from "@/features/team/lib/send-invitation-email"
import {
  memberPositions,
  memberPositionSchema,
  type MemberPosition,
} from "@/features/team/types/team"
import { getDb, type Database } from "@/lib/db"
import * as schema from "@/lib/db/schema"
import { parseEnv } from "@/lib/parse-env"

const SIGN_UP_PATH = "/sign-up/email"

const signupTargetSchema = z.union([
  z.object({ invitationId: z.string().min(1), invitationToken: z.string().min(1) }),
  z.object({ portalAccessId: z.string().min(1), portalToken: z.string().min(1) }),
  z.object({ organizationName: organizationNameSchema }),
])

/**
 * A signup either joins a Kanzlei by invitation, opens a client's access to the
 * portal, or founds a new Kanzlei.
 */
function parseSignupTarget(body: unknown) {
  const result = signupTargetSchema.safeParse(body)
  if (!result.success) {
    throw new APIError("BAD_REQUEST", {
      code: "INVALID_ORGANIZATION_NAME",
      message: "A valid organizationName is required",
    })
  }
  return result.data
}

type StoredInvitation = {
  id: string
  organizationId: string
  email: string
  role: string
  status: string
  position: MemberPosition
  expiresAt: Date
}

type AuthContext = { context: { adapter: Parameters<typeof getCurrentAdapter>[0]; secret: string } }

/** The invitation a signup refers to, if its link and recipient are right. */
async function findInvitation(
  ctx: AuthContext,
  target: { invitationId: string; invitationToken: string },
  email: string
) {
  const adapter = await getCurrentAdapter(ctx.context.adapter)
  const invitation = isInvitationToken(
    ctx.context.secret,
    target.invitationId,
    target.invitationToken
  )
    ? await adapter.findOne<StoredInvitation>({
        model: "invitation",
        where: [{ field: "id", value: target.invitationId }],
      })
    : null
  if (
    !invitation ||
    invitation.status !== "pending" ||
    invitation.expiresAt < new Date() ||
    invitation.email.toLowerCase() !== email.toLowerCase()
  ) {
    throw new APIError("BAD_REQUEST", {
      code: "INVITATION_NOT_FOUND",
      message: "The invitation is invalid or expired",
    })
  }
  return invitation
}

/** Clients only get an account through the link in their invitation email. */
async function assertPortalInvitation(
  db: Database,
  secret: string,
  target: { portalAccessId: string; portalToken: string },
  body: unknown
) {
  const { email } = z.object({ email: z.string() }).parse(body)
  const invitation = await findPortalInvitation(
    db,
    secret,
    target.portalAccessId,
    target.portalToken
  )
  if (invitation?.email !== email.toLowerCase()) {
    throw new APIError("BAD_REQUEST", {
      code: "INVITATION_NOT_FOUND",
      message: "The invitation is invalid or expired",
    })
  }
}

/** Better Auth itself accepts any string, even an empty one. */
function assertUserName(body: unknown) {
  const result = z.object({ name: userNameSchema.optional() }).safeParse(body)
  if (!result.success) {
    throw new APIError("BAD_REQUEST", {
      code: "INVALID_USER_NAME",
      message: "A valid name is required",
    })
  }
}

const positionField = {
  type: [...memberPositions],
  required: true,
  defaultValue: "employee",
} satisfies DBFieldAttribute

export type AuthOptions = {
  db: Database
  secret: string
  baseURL: string
  /** Runs work such as sending email after the response; awaited if omitted. */
  runInBackground?: (task: Promise<unknown>) => void
}

export function createAuth({ db, secret, baseURL, runInBackground }: AuthOptions) {
  return betterAuth({
    appName: "advoc8.me",
    secret,
    baseURL,
    // Transactions make signup all-or-nothing, see `account.create.before`.
    database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      // Also makes signup answer the same whether or not the email is taken;
      // the owner of the address is told by email instead.
      requireEmailVerification: true,
      onExistingUserSignUp: ({ user }) => sendExistingAccountEmail(user, baseURL),
      sendResetPassword: ({ user, url, token }) =>
        sendResetPasswordEmail(user, url, token),
      resetPasswordTokenExpiresIn: LINK_LIFETIME_SECONDS,
      revokeSessionsOnPasswordReset: true,
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: LINK_LIFETIME_SECONDS,
      sendVerificationEmail: ({ user, url, token }) =>
        sendVerificationEmail(user, url, token),
    },
    user: {
      additionalFields: {
        // Never accepted from users; changed through `/api/team` only.
        isAdmin: { type: "boolean", required: true, defaultValue: false, input: false },
      },
      // Two links: first the current address approves, then the new one is
      // verified. An open session alone can't take over the account.
      changeEmail: {
        enabled: true,
        sendChangeEmailConfirmation: ({ user, newEmail, url, token }) =>
          sendChangeEmailConfirmation(user, newEmail, url, token),
      },
    },
    advanced: runInBackground
      ? { backgroundTasks: { handler: runInBackground } }
      : undefined,
    // Shared between server instances; active in production only.
    rateLimit: { storage: "database" },
    plugins: [
      organization({
        // Everyone belongs to one Kanzlei, which is created at signup.
        allowUserToCreateOrganization: false,
        requireEmailVerificationOnInvitation: true,
        invitationExpiresIn: INVITATION_LIFETIME_SECONDS,
        schema: {
          member: { additionalFields: { position: positionField } },
          invitation: { additionalFields: { position: positionField } },
        },
        sendInvitationEmail: ({ invitation, inviter, organization }) =>
          sendInvitationEmail({
            invitation: {
              id: invitation.id,
              email: invitation.email,
              expiresAt: invitation.expiresAt,
              position: memberPositionSchema.parse(
                (invitation as { position?: unknown }).position
              ),
            },
            inviterName: inviter.user.name,
            organizationName: organization.name,
            url: invitationUrl(baseURL, secret, invitation.id),
          }),
        organizationHooks: {
          beforeAcceptInvitation: async ({ user }) => {
            const [membership] = await db
              .select({ id: schema.member.id })
              .from(schema.member)
              .where(eq(schema.member.userId, user.id))
              .limit(1)
            if (membership) {
              throw new APIError("BAD_REQUEST", {
                code: "ALREADY_IN_ORGANIZATION",
                message: "The user already belongs to an organization",
              })
            }
          },
          // Better Auth only copies the role to the new member.
          afterAcceptInvitation: async ({ invitation, member, user }) => {
            const position = memberPositionSchema.parse(
              (invitation as { position?: unknown }).position
            )
            await db.transaction(async (tx) => {
              await tx
                .update(schema.member)
                .set({ position })
                .where(eq(schema.member.id, member.id))
              await tx
                .update(schema.user)
                .set({ isAdmin: invitation.role === "admin" })
                .where(eq(schema.user.id, user.id))
            })
          },
        },
      }),
    ],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // The team is managed through `/api/team`, which keeps role, `isAdmin`
        // and position together. Calls from our own server have no request.
        if (
          ctx.request &&
          ctx.path.startsWith("/organization/") &&
          ctx.path !== "/organization/accept-invitation"
        ) {
          throw new APIError("NOT_FOUND")
        }
        if (ctx.path === SIGN_UP_PATH) {
          const target = parseSignupTarget(ctx.body)
          if ("portalAccessId" in target) {
            await assertPortalInvitation(db, secret, target, ctx.body)
          }
        }
        if (ctx.path === SIGN_UP_PATH || ctx.path === "/update-user") {
          assertUserName(ctx.body)
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user, ctx) => {
            if (ctx?.path !== SIGN_UP_PATH) return
            const target = parseSignupTarget(ctx.body)
            // Checked in `hooks.before`; the link was sent to this address.
            if ("portalAccessId" in target) return { data: { emailVerified: true } }
            if (!("invitationId" in target)) return
            const invitation = await findInvitation(ctx, target, user.email)
            // The link was sent to this address, so it needs no second email.
            return {
              data: { emailVerified: true, isAdmin: invitation.role === "admin" },
            }
          },
        },
      },
      account: {
        create: {
          /**
           * Signup stores the password in the same transaction as the user, so
           * the membership is created here: if it fails, the user is rolled
           * back too. `user.create.after` would only run after the commit.
           */
          before: async (account, ctx) => {
            if (ctx?.path !== SIGN_UP_PATH) return
            const target = parseSignupTarget(ctx.body)
            // Clients belong to no Kanzlei; they accept after logging in.
            if ("portalAccessId" in target) return
            const adapter = await getCurrentAdapter(ctx.context.adapter)
            const createdAt = new Date()

            if ("invitationId" in target) {
              const { email } = z.object({ email: z.string() }).parse(ctx.body)
              const invitation = await findInvitation(ctx, target, email)
              await adapter.update({
                model: "invitation",
                where: [{ field: "id", value: invitation.id }],
                update: { status: "accepted" },
              })
              await adapter.create({
                model: "member",
                data: {
                  organizationId: invitation.organizationId,
                  userId: account.userId,
                  role: invitation.role,
                  position: invitation.position,
                  createdAt,
                },
              })
              return
            }

            const name = target.organizationName
            const created = await adapter.create<Record<string, unknown>, { id: string }>({
              model: "organization",
              data: { name, slug: createOrganizationSlug(name), createdAt },
            })
            await adapter.create({
              model: "member",
              data: {
                organizationId: created.id,
                userId: account.userId,
                role: "owner",
                position: "lawyer" satisfies MemberPosition,
                createdAt,
              },
            })
          },
        },
      },
      session: {
        create: {
          /** Every session starts in the user's first Kanzlei. */
          before: async (session, ctx) => {
            if (!ctx) return
            const adapter = await getCurrentAdapter(ctx.context.adapter)
            const [membership] = await adapter.findMany<{ organizationId: string }>({
              model: "member",
              where: [{ field: "userId", value: session.userId }],
              sortBy: { field: "createdAt", direction: "asc" },
              limit: 1,
            })
            return {
              data: { activeOrganizationId: membership?.organizationId ?? null },
            }
          },
        },
      },
    },
  })
}

export type Auth = ReturnType<typeof createAuth>

const authEnvSchema = z.object({
  BETTER_AUTH_SECRET: z
    .string({ error: "is missing" })
    .min(32, { error: "must have at least 32 characters" }),
  BETTER_AUTH_URL: z.url({ error: "must be the app's URL" }),
})

let current: { db: Database; auth: Auth } | undefined

/** The app's Better Auth instance, created on first use for each database. */
export function getAuth(): Auth {
  const db = getDb()
  if (current?.db !== db) {
    const env = parseEnv(authEnvSchema)
    const auth = createAuth({
      db,
      secret: env.BETTER_AUTH_SECRET,
      baseURL: env.BETTER_AUTH_URL,
      // Waiting for Resend would reveal by response time which emails exist.
      runInBackground: (task) => after(task),
    })
    current = { db, auth }
  }
  return current.auth
}

/** The secret also signs the links in invitation emails. */
export const getAuthEnv = () => parseEnv(authEnvSchema)
export const getAuthSecret = () => getAuthEnv().BETTER_AUTH_SECRET
