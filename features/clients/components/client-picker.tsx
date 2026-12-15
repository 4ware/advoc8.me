"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useClients } from "@/features/clients/hooks/use-clients"

type Choice = { id: string; name: string }

function ClientSearch({ id, onChoose }: { id: string; onChoose: (client: Choice) => void }) {
  const [search, setSearch] = React.useState("")
  const deferredSearch = React.useDeferredValue(search.trim())
  const { data } = useClients({ search: deferredSearch || undefined })
  return (
    <>
      <Input
        id={id}
        type="search"
        className="h-10"
        placeholder="Name oder Nummer suchen"
        autoComplete="off"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        // Enter would otherwise save the whole form.
        onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
      />
      {deferredSearch ? (
        <ul className="rounded-md border bg-card">
          {data?.clients.slice(0, 6).map((client) => (
            <li key={client.id} className="border-t first:border-t-0">
              <button
                type="button"
                className="w-full cursor-pointer px-3 py-2 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted"
                onClick={() => onChoose(client)}
              >
                {client.name}{" "}
                <span className="text-muted-foreground">(Nr. {client.number})</span>
              </button>
            </li>
          ))}
          {data?.clients.length === 0 ? (
            <li className="px-3 py-2 text-sm text-muted-foreground">Kein Mandant gefunden.</li>
          ) : null}
        </ul>
      ) : null}
    </>
  )
}

/** Finds one of many clients. */
export function ClientPicker({
  label = "Mandant (optional)",
  initialName,
  value,
  error,
  onChange,
}: {
  label?: string
  /** Name of the client the form starts with. */
  initialName: string
  value: string
  error?: string
  onChange: (clientId: string) => void
}) {
  const id = React.useId()
  const [name, setName] = React.useState(initialName)
  return (
    <Field className="gap-2">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {value ? (
        <div className="flex h-10 items-center justify-between gap-2 rounded-md border px-2.5 text-sm">
          <span className="truncate">{name}</span>
          <Button
            id={id}
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`Mandant ${name} entfernen`}
            onClick={() => onChange("")}
          >
            Entfernen
          </Button>
        </div>
      ) : (
        <ClientSearch
          id={id}
          onChoose={(client) => {
            setName(client.name)
            onChange(client.id)
          }}
        />
      )}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </Field>
  )
}
