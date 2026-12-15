import type { Metadata } from "next"
import { InvoiceView } from "@/features/billing/components/invoice-view"
import { WorkspaceShell } from "@/features/dashboard/components/workspace-shell"
import { requireWorkspace } from "@/features/dashboard/lib/require-workspace"

export const metadata: Metadata = { title: "Rechnung — advoc8.me" }

export default async function InvoicePage({ params }: PageProps<"/billing/[id]">) {
  const [{ id }, { user, workspace }] = await Promise.all([params, requireWorkspace()])
  return (
    <WorkspaceShell user={user} workspace={workspace} title="Abrechnung" activeHref="/billing">
      <InvoiceView invoiceId={id} />
    </WorkspaceShell>
  )
}
