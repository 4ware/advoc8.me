import type { Metadata } from "next"
import { EmailRequestForm } from "@/features/auth/components/email-request-form"
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form"

export const metadata: Metadata = {
  title: "Neues Passwort — advoc8.me",
  // The address contains the reset token.
  referrer: "no-referrer",
}

/** Target of reset links: `?token=` when valid, `?error=` otherwise. */
export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams
  return typeof token === "string" && token ? (
    <ResetPasswordForm token={token} />
  ) : (
    <EmailRequestForm purpose="reset-password" linkFailed />
  )
}
