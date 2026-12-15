"use client"

import * as React from "react"
import { PlusIcon } from "lucide-react"
import Link from "next/link"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { TextLink } from "@/components/text-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ConflictSearchDialog } from "@/features/clients/components/conflict-search-dialog"
import {
  ClientStatusBadge,
  ConflictStatusBadge,
} from "@/features/clients/components/status-badges"
import { useClients } from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import {
  clientFilters,
  clientStatusLabels,
  type ClientListItem,
} from "@/features/clients/types/client"

const filterLabels = { ...clientStatusLabels, "deletion-due": "Löschung fällig" }

function ClientRow({ client }: { client: ClientListItem }) {
  return (
    <TableRow>
      <TableCell className="pl-5 text-muted-foreground">{client.number}</TableCell>
      <TableCell>
        <TextLink href={`/clients/${client.id}`}>{client.name}</TextLink>
        <p className="text-xs text-muted-foreground">
          {[client.email, client.city].filter(Boolean).join(" · ")}
        </p>
      </TableCell>
      <TableCell className="max-sm:hidden">{client.responsible ?? "–"}</TableCell>
      <TableCell className="pr-5">
        <div className="flex flex-wrap gap-1.5">
          <ClientStatusBadge status={client.status} />
          {client.conflictStatus === "clear" ? null : (
            <ConflictStatusBadge status={client.conflictStatus} />
          )}
          {client.deletionDue ? <Badge variant="destructive">Löschung fällig</Badge> : null}
        </div>
      </TableCell>
    </TableRow>
  )
}

export function ClientList() {
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState("")
  // Typing stays fast while the list follows.
  const deferredSearch = React.useDeferredValue(search.trim())
  const { data, error, isPending } = useClients({
    search: deferredSearch || undefined,
    filter: clientFilters.find((value) => value === filter),
  })
  const isFiltered = Boolean(deferredSearch || filter)

  return (
    <>
      <PageHeading title="Mandanten" description="Alle Mandanten Ihrer Kanzlei.">
        <ConflictSearchDialog />
        <Button className="h-10 px-4" render={<Link href="/clients/new" />}>
          <PlusIcon />
          Mandant anlegen
        </Button>
      </PageHeading>
      <div className="mt-7 flex flex-wrap gap-3">
        <Input
          type="search"
          aria-label="Mandanten suchen"
          placeholder="Name, Nummer, E-Mail oder Ort"
          className="h-10 max-w-sm bg-card"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <NativeSelect
          aria-label="Nach Status filtern"
          className="h-10 bg-card"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <NativeSelectOption value="">Alle</NativeSelectOption>
          {clientFilters.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {filterLabels[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="mt-5 flex flex-col gap-3">
        {error ? <FormMessage>{getClientErrorMessage(error)}</FormMessage> : null}
        {isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Mandanten werden geladen …
          </p>
        ) : null}
        {data?.clients.length ? (
          <div className="rounded-[8px] border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Nr.</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="max-sm:hidden">Zuständig</TableHead>
                  <TableHead className="pr-5">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.clients.map((client) => (
                  <ClientRow key={client.id} client={client} />
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null}
        {data?.clients.length === 0 ? (
          <p className="rounded-[8px] border bg-card px-5 py-12 text-center text-sm text-muted-foreground">
            {isFiltered ? "Keine passenden Mandanten gefunden." : "Noch keine Mandanten."}
          </p>
        ) : null}
        {data && data.total > data.clients.length ? (
          <p className="text-sm text-muted-foreground">
            {data.clients.length} von {data.total} Mandanten. Bitte grenzen Sie die Suche ein.
          </p>
        ) : null}
      </div>
    </>
  )
}
