import nextEnv from "@next/env"
import type { Page } from "@playwright/test"
import { createEmailVerificationToken } from "better-auth/api"
import { desc, eq, inArray } from "drizzle-orm"
import { portalInvitationUrl } from "@/features/portal/lib/portal-access"
import { invitationUrl } from "@/features/team/lib/send-invitation-email"
import { getDb } from "@/lib/db"
import {
  clientPortalAccess,
  invitation,
  member,
  organization,
  user,
  verification,
} from "@/lib/db/schema"

// The tests need the dev server's database and secret to build the links that
// would arrive by email: `@advoc8.test` addresses never receive any.
nextEnv.loadEnvConfig(process.cwd(), true)

export const password = "sicheres-passwort"

export function createAccount() {
  const id = crypto.randomUUID().slice(0, 8)
  return { email: `e2e-${id}@advoc8.test`, organizationName: `Kanzlei ${id}`, name: "Julia Meyer" }
}
export type Account = ReturnType<typeof createAccount>

export async function signUp(page: Page, account: Account) {
  await page.goto("/signup")
  await page.getByLabel("Kanzleiname").fill(account.organizationName)
  await page.getByLabel("Ihr Name").fill(account.name)
  await page.getByLabel("E-Mail-Adresse").fill(account.email)
  await page.getByLabel("Passwort", { exact: true }).fill(password)
  await page.getByLabel("Passwort wiederholen", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Kanzlei registrieren" }).click()
  await page.getByRole("heading", { name: "Bitte bestätigen Sie Ihre E-Mail-Adresse." }).waitFor()
}

export async function verificationLink(email: string) {
  const token = await createEmailVerificationToken(process.env.BETTER_AUTH_SECRET!, email)
  return `/api/auth/verify-email?token=${token}&callbackURL=%2Fverify-email`
}

/** The link of one step of an email change, as sent to the old or new address. */
export async function emailChangeLink(
  email: string,
  newEmail: string,
  step: "confirmed" | "changed"
) {
  const [account] = await getDb().select().from(user).where(eq(user.email, email))
  const token = await createEmailVerificationToken(
    process.env.BETTER_AUTH_SECRET!,
    email,
    newEmail,
    undefined,
    {
      requestType:
        step === "confirmed" ? "change-email-confirmation" : "change-email-verification",
      userId: account.id,
    }
  )
  const callbackURL = encodeURIComponent(`/profile?email=${step}`)
  return `/api/auth/verify-email?token=${token}&callbackURL=${callbackURL}`
}

/** The link from the invitation email. */
export async function invitationLink(email: string) {
  const [row] = await getDb().select().from(invitation).where(eq(invitation.email, email))
  return invitationUrl(process.env.BETTER_AUTH_URL!, process.env.BETTER_AUTH_SECRET!, row.id)
}

/** The link from the invitation to the client portal. */
export async function portalInvitationLink(email: string) {
  const [row] = await getDb()
    .select()
    .from(clientPortalAccess)
    .where(eq(clientPortalAccess.email, email))
  return portalInvitationUrl(
    process.env.BETTER_AUTH_URL!,
    process.env.BETTER_AUTH_SECRET!,
    row.id
  )
}

export async function resetLink(email: string) {
  const db = getDb()
  const [account] = await db.select().from(user).where(eq(user.email, email))
  const [row] = await db
    .select()
    .from(verification)
    .where(eq(verification.value, account.id))
    .orderBy(desc(verification.createdAt))
    .limit(1)
  const token = row.identifier.replace("reset-password:", "")
  return `/api/auth/reset-password/${token}?callbackURL=%2Freset-password`
}

/** Removes the account and its Kanzlei; only ever touches e2e addresses. */
export async function deleteAccount({ email }: Account) {
  const db = getDb()
  const owned = await db
    .select({ id: member.organizationId })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(user.email, email))
  if (owned.length) {
    await db.delete(organization).where(inArray(organization.id, owned.map(({ id }) => id)))
  }
  await db.delete(user).where(eq(user.email, email))
}
