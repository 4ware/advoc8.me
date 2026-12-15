import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getSession } from "@/features/auth/lib/session"
import { Dashboard } from "@/features/dashboard/components/dashboard"
import { getWorkspace } from "@/features/dashboard/lib/get-workspace"
import { getGreeting } from "@/features/dashboard/lib/greeting"
import { getDashboardSection } from "@/features/dashboard/lib/sections"
import { isPortalUser } from "@/features/portal/lib/portal-access"
import { getDb } from "@/lib/db"

export const metadata: Metadata = { title: "Übersicht — advoc8.me" }

export default async function DashboardPage({
  searchParams,
}: PageProps<"/dashboard">) {
  const session = await getSession()
  if (!session) redirect("/login")
  const workspace = await getWorkspace(
    session.user.id,
    session.session.activeOrganizationId
  )
  // Clients log in on the same page as the Kanzlei.
  if (!workspace && (await isPortalUser(getDb(), session.user.id))) redirect("/portal")
  return (
    <Dashboard
      user={{ name: session.user.name, email: session.user.email }}
      workspace={workspace}
      section={getDashboardSection((await searchParams).section).id}
      {...getGreeting(new Date())}
    />
  )
}
