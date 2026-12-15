import { TextLink } from "@/components/text-link"
import { Badge } from "@/components/ui/badge"
import { invoiceKindLabels, type InvoiceListItem } from "@/features/billing/types/billing"
import { formatDate } from "@/lib/format-date"
import { formatMoney } from "@/lib/money"

export function InvoiceStatusBadge({
  item,
}: {
  item: Pick<InvoiceListItem, "status" | "kind" | "open" | "isOverdue" | "received">
}) {
  if (item.status === "draft") return <Badge variant="outline">Entwurf</Badge>
  if (item.status === "cancelled") return <Badge variant="outline">Storniert</Badge>
  if (item.kind === "cancellation") return null
  if (item.isOverdue) return <Badge variant="destructive">Überfällig</Badge>
  if (item.open > 0) {
    return <Badge variant="secondary">{item.received > 0 ? "Teilweise bezahlt" : "Offen"}</Badge>
  }
  if (item.open < 0) return <Badge variant="secondary">Guthaben</Badge>
  return <Badge variant="outline">Erledigt</Badge>
}

export function InvoiceItems({
  invoices,
  showCase = true,
}: {
  invoices: InvoiceListItem[]
  showCase?: boolean
}) {
  return (
    <ul aria-label="Rechnungen">
      {invoices.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 border-t px-5 py-3.5 text-sm first:border-t-0"
        >
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <TextLink href={`/billing/${item.id}`}>
                {invoiceKindLabels[item.kind]} {item.number ?? ""}
              </TextLink>
              <InvoiceStatusBadge item={item} />
            </p>
            {showCase ? (
              <p className="mt-0.5 break-words text-muted-foreground">
                {item.clientName} · {item.caseReference} {item.caseTitle}
              </p>
            ) : null}
            {item.issuedOn ? (
              <p className="mt-0.5 text-muted-foreground">
                Vom {formatDate(item.issuedOn)}
                {item.open > 0 && item.dueOn ? `, fällig am ${formatDate(item.dueOn)}` : ""}
              </p>
            ) : null}
          </div>
          {item.status === "draft" ? null : (
            <div className="ml-auto text-right tabular-nums">
              <p className="font-medium">{formatMoney(item.due)}</p>
              {item.open && item.open !== item.due ? (
                <p className="mt-0.5 text-muted-foreground">
                  {item.open > 0
                    ? `Noch offen: ${formatMoney(item.open)}`
                    : `Zu erstatten: ${formatMoney(-item.open)}`}
                </p>
              ) : null}
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
