import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { LoginForm } from "@/features/auth/components/login-form"
import { getSession } from "@/features/auth/lib/session"

export const metadata: Metadata = { title: "Anmelden — advoc8.me" }

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getSession()) redirect("/dashboard")
  const { reset } = await searchParams
  return <LoginForm passwordReset={reset === "1"} />
}
