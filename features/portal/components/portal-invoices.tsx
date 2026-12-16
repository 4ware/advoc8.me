import { Panel, PanelEmpty } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { invoiceKindLabels } from "@/features/billing/types/billing"
import { DownloadButton } from "@/features/portal/components/download-button"
import type { PortalClient, PortalInvoice } from "@/features/portal/types/portal"
import { formatDate } from "@/lib/format-date"
import { formatMoney } from "@/lib/money"

const states: Record<
  PortalInvoice["state"],
  { label: string; variant: "destructive" | "secondary" | "outline" }
> = {
  open: { label: "Offen", variant: "secondary" },
  overdue: { label: "Überfällig", variant: "destructive" },
  paid: { label: "Bezahlt", variant: "outline" },
  credit: { label: "Guthaben", variant: "secondary" },
  settled: { label: "Verrechnet", variant: "outline" },
  cancelled: { label: "Storniert", variant: "outline" },
  cancellation: { label: "Storno", variant: "outline" },
}

const isPayable = ({ state }: PortalInvoice) => state === "open" || state === "overdue"

function describe(invoice: PortalInvoice) {
  if (invoice.state === "credit") return `${formatMoney(-invoice.open)} zu Ihren Gunsten`
  if (!isPayable(invoice)) return null
  const parts = [
    invoice.received ? `noch ${formatMoney(invoice.open)} offen` : null,
    invoice.dueOn ? `zu zahlen bis ${formatDate(invoice.dueOn)}` : null,
  ]
  return parts.filter(Boolean).join(", ")
}

/** Invoices the Kanzlei has shared; drafts never appear here. */
export function PortalInvoices({ client }: { client: PortalClient }) {
  const open = client.invoices.filter(isPayable).reduce((sum, invoice) => sum + invoice.open, 0)
  return (
    <Panel
      title="Rechnungen"
      action={
        client.invoices.length ? (
          <p className="text-sm">
            Offen: <strong className="tabular-nums">{formatMoney(open)}</strong>
          </p>
        ) : null
      }
    >
      {client.invoices.length ? (
        <ul>
          {client.invoices.map((invoice) => {
            const { label, variant } = states[invoice.state]
            const details = describe(invoice)
            return (
              <li
                key={invoice.id}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t px-5 py-4 text-sm first:border-t-0"
              >
                <div className="min-w-0 flex-1 basis-56">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {invoiceKindLabels[invoice.kind]} {invoice.number}
                    <Badge variant={variant}>{label}</Badge>
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    vom {formatDate(invoice.issuedOn)}
                    {details ? ` · ${details}` : ""}
                  </p>
                </div>
                <p className="font-medium tabular-nums">{formatMoney(invoice.due)}</p>
                <DownloadButton clientId={client.clientId} document={invoice.file} />
              </li>
            )
          })}
        </ul>
      ) : (
        <PanelEmpty>Noch keine Rechnungen.</PanelEmpty>
      )}
      <p className="border-t px-5 py-4 text-sm text-muted-foreground">
        Die Bankverbindung steht auf der Rechnung. Zahlungen erscheinen hier, sobald die Kanzlei
        sie gebucht hat.
      </p>
    </Panel>
  )
}
