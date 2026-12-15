import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { SignupForm } from "@/features/auth/components/signup-form"
import { getSession } from "@/features/auth/lib/session"

export const metadata: Metadata = { title: "Kanzlei registrieren — advoc8.me" }

export default async function SignupPage() {
  if (await getSession()) redirect("/dashboard")
  return <SignupForm />
}
