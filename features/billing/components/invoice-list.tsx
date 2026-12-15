"use client"

import * as React from "react"
import Link from "next/link"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { InvoiceItems } from "@/features/billing/components/invoice-items"
import { useBillingSettings, useInvoices } from "@/features/billing/hooks/use-billing"
import { getBillingErrorMessage } from "@/features/billing/lib/billing-error"
import { formatMoney } from "@/lib/money"

function Sums({ openSum, overdueSum }: { openSum?: number; overdueSum?: number }) {
  return (
    <dl className="mt-7 grid grid-cols-2 gap-4 max-[560px]:grid-cols-1">
      {[
        { label: "Offene Posten", value: openSum },
        { label: "Davon überfällig", value: overdueSum },
      ].map(({ label, value }) => (
        <div key={label} className="rounded-[8px] border bg-card p-5">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          {/* A dash until it is known: zero would be a false all-clear. */}
          <dd className="mt-2 text-[28px] leading-none font-semibold tracking-[-0.8px] tabular-nums">
            {value === undefined ? "–" : formatMoney(value)}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Open items of the Kanzlei, or all its invoices. */
export function InvoiceList() {
  const [search, setSearch] = React.useState("")
  const [view, setView] = React.useState<"open" | "all">("open")
  const deferredSearch = React.useDeferredValue(search.trim())
  const settings = useBillingSettings()
  // The sums always cover the whole Kanzlei, whatever is searched for.
  const open = useInvoices({ view: "open" })
  const { data, error } = useInvoices({ view, search: deferredSearch || undefined })
  return (
    <>
      <PageHeading title="Abrechnung" description="Rechnungen, offene Posten und Zahlungseingänge.">
        {settings.data?.canManage ? (
          <Button
            variant="outline"
            className="h-10 px-4"
            render={<Link href="/organization" />}
          >
            Kanzlei bearbeiten
          </Button>
        ) : null}
      </PageHeading>
      {settings.data?.settings === null ? (
        <div className="mt-5">
          <FormMessage>
            Bevor Sie Rechnungen stellen können, fehlen noch die{" "}
            <Link href="/organization" className="font-medium underline underline-offset-4">
              Rechnungsangaben Ihrer Kanzlei
            </Link>
            .
          </FormMessage>
        </div>
      ) : null}
      <Sums
        openSum={open.isError ? undefined : open.data?.openSum}
        overdueSum={open.isError ? undefined : open.data?.overdueSum}
      />
      <div className="mt-5 flex flex-wrap gap-3">
        <Input
          type="search"
          aria-label="Rechnungen suchen"
          placeholder="Rechnungsnummer, Mandant oder Akte"
          className="h-10 w-full bg-card sm:w-80"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <NativeSelect
          aria-label="Ansicht"
          className="h-10 bg-card"
          value={view}
          onChange={(event) => setView(event.target.value === "all" ? "all" : "open")}
        >
          <NativeSelectOption value="open">Offene Posten</NativeSelectOption>
          <NativeSelectOption value="all">Alle Rechnungen und Entwürfe</NativeSelectOption>
        </NativeSelect>
      </div>
      <div className="mt-5 flex flex-col gap-3">
        {error ? <FormMessage>{getBillingErrorMessage(error)}</FormMessage> : null}
        {data?.invoices.length ? (
          <div className="rounded-[8px] border bg-card">
            <InvoiceItems invoices={data.invoices} />
          </div>
        ) : data && !error ? (
          <p className="rounded-[8px] border bg-card px-5 py-12 text-center text-sm text-muted-foreground">
            {deferredSearch
              ? "Keine passenden Rechnungen gefunden."
              : view === "open"
                ? "Keine offenen Posten. Rechnungen entwerfen Sie in der jeweiligen Akte."
                : "Noch keine Rechnungen. Sie entwerfen sie in der jeweiligen Akte."}
          </p>
        ) : error ? null : (
          <p role="status" className="text-sm text-muted-foreground">
            Rechnungen werden geladen …
          </p>
        )}
        {data && data.total > data.invoices.length ? (
          <p className="text-sm text-muted-foreground">
            {data.invoices.length} von {data.total} Rechnungen. Bitte grenzen Sie die Suche ein.
          </p>
        ) : null}
      </div>
    </>
  )
}
