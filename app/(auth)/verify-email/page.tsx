import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { EmailRequestForm } from "@/features/auth/components/email-request-form"
import { getSession } from "@/features/auth/lib/session"

export const metadata: Metadata = { title: "E-Mail bestätigen — advoc8.me" }

/** Target of verification links: logged in on success, `?error=` otherwise. */
export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  if (await getSession()) redirect("/dashboard")
  const { error } = await searchParams
  return <EmailRequestForm purpose="verify-email" linkFailed={Boolean(error)} />
}
