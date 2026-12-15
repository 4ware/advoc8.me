import { describeTotals } from "@/features/billing/lib/describe-totals"
import type { InvoiceCalculation } from "@/features/billing/types/billing"
import { formatMoney } from "@/lib/money"
import { cn } from "@/lib/utils"

export function InvoiceTotals({ calculation }: { calculation: InvoiceCalculation }) {
  return (
    <dl aria-label="Summen" className="ml-auto flex max-w-md flex-col gap-1.5 p-5 text-sm">
      {describeTotals(calculation).map(({ label, amount, isStrong }) => (
        <div
          key={label}
          className={cn("flex justify-between gap-6", isStrong && "font-semibold text-heading")}
        >
          <dt>{label}</dt>
          <dd className="whitespace-nowrap tabular-nums">{formatMoney(amount)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** One line with its amount, and room for buttons. */
export function LineRow({
  title,
  detail,
  amount,
  children,
}: {
  title: string
  detail: string
  amount: number
  children?: React.ReactNode
}) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 border-t px-5 py-3 text-sm first:border-t-0">
      <div className="min-w-0 flex-1 basis-56">
        <p className="break-words whitespace-pre-line">{title}</p>
        {detail ? <p className="mt-0.5 text-muted-foreground">{detail}</p> : null}
      </div>
      <div className="ml-auto flex items-center gap-2">
        {children}
        <p className="min-w-24 text-right tabular-nums">{formatMoney(amount)}</p>
      </div>
    </li>
  )
}
