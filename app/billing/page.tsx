import type { Metadata } from "next"
import { InvoiceList } from "@/features/billing/components/invoice-list"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"

export const metadata: Metadata = { title: "Abrechnung — advoc8.me" }

export default async function BillingPage() {
  const { user, workspace } = await requireWorkspace()
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Abrechnung" activeHref="/billing">
      <InvoiceList />
    </WorkspaceShell>
  )
}
