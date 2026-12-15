import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getSession } from "@/features/auth/lib/session"
import { Dashboard } from "@/features/dashboard/components/dashboard"
import { getWorkspace } from "@/features/dashboard/lib/get-workspace"
import { getGreeting } from "@/features/dashboard/lib/greeting"

export const metadata: Metadata = { title: "Übersicht — advoc8.me" }

export default async function DashboardPage() {
  const session = await getSession()
  if (!session) redirect("/login")
  const workspace = await getWorkspace(
    session.user.id,
    session.session.activeOrganizationId
  )
  return (
    <Dashboard user={{ name: session.user.name, email: session.user.email }} workspace={workspace} {...getGreeting(new Date())} />
  )
}
