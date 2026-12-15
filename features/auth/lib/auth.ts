import { getCurrentAdapter } from "@better-auth/core/context"
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { APIError, createAuthMiddleware } from "better-auth/api"
import { organization } from "better-auth/plugins/organization"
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
import { getDb, type Database } from "@/lib/db"
import * as schema from "@/lib/db/schema"
import { parseEnv } from "@/lib/parse-env"

const SIGN_UP_PATH = "/sign-up/email"

function parseOrganizationName(body: unknown) {
  const result = z.object({ organizationName: organizationNameSchema }).safeParse(body)
  if (!result.success) {
    throw new APIError("BAD_REQUEST", {
      code: "INVALID_ORGANIZATION_NAME",
      message: "A valid organizationName is required",
    })
  }
  return result.data.organizationName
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

export type AuthOptions = {
  db: Parameters<typeof drizzleAdapter>[0]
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
    plugins: [organization()],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === SIGN_UP_PATH) parseOrganizationName(ctx.body)
        if (ctx.path === SIGN_UP_PATH || ctx.path === "/update-user") {
          assertUserName(ctx.body)
        }
      }),
    },
    databaseHooks: {
      account: {
        create: {
          /**
           * Signup stores the password in the same transaction as the user, so
           * the Kanzlei is created here: if it fails, the user is rolled back
           * too. `user.create.after` would only run after the commit.
           */
          before: async (account, ctx) => {
            if (ctx?.path !== SIGN_UP_PATH) return
            const name = parseOrganizationName(ctx.body)
            const adapter = await getCurrentAdapter(ctx.context.adapter)
            const createdAt = new Date()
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
