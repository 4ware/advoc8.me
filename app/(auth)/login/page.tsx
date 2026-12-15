import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { LoginForm } from "@/features/auth/components/login-form"
import { emailChangeNotice } from "@/features/auth/lib/email-change-notice"
import { getSession } from "@/features/auth/lib/session"

export const metadata: Metadata = { title: "Anmelden — advoc8.me" }

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getSession()) redirect("/dashboard")
  const { reset, email } = await searchParams
  const notice =
    reset === "1"
      ? "Ihr Passwort wurde geändert. Sie können sich jetzt anmelden."
      : emailChangeNotice(email)
  return <LoginForm notice={notice} />
}
