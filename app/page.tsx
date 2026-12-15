import { redirect } from "next/navigation"
import { getSession } from "@/features/auth/lib/session"
import { LandingPage } from "@/features/landing/components/landing-page"

export default async function Page() {
  if (await getSession()) redirect("/dashboard")
  return <LandingPage />
}
