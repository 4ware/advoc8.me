"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { TextLink } from "@/components/text-link"
import { ClientForm } from "@/features/clients/components/client-form"
import { ConflictMatches } from "@/features/clients/components/conflict-matches"
import { useConflictSearch, useCreateClient } from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { getClientName } from "@/features/clients/lib/client-name"
import { emptyClient, type CreateClientValues } from "@/features/clients/types/client"

/** Checks for conflicts first; with hits, saving takes a second click. */
export function NewClient() {
  const router = useRouter()
  const search = useConflictSearch()
  const create = useCreateClient()
  const seenNames = React.useRef("")
  const matches = search.data ?? []
  const error = search.error ?? create.error

  const handleSubmit = async (values: CreateClientValues) => {
    const names = { clientName: getClientName(values), opponents: values.opponents }
    const key = JSON.stringify(names)
    try {
      if (seenNames.current !== key) {
        const found = await search.mutateAsync(names)
        seenNames.current = key
        if (found.length) return
      }
      const { id } = await create.mutateAsync(values)
      router.push(`/clients/${id}`)
    } catch {
      // Shown through `error`.
    }
  }

  return (
    <>
      <PageHeading
        title="Mandant anlegen"
        description={<TextLink href="/clients">Zurück zu allen Mandanten</TextLink>}
      />
      <div className="mt-7">
        <ClientForm
          defaultValues={emptyClient}
          withOpponents
          submitLabel={matches.length ? "Trotzdem als Anfrage anlegen" : "Mandant anlegen"}
          message={
            <>
              {matches.length ? (
                <div role="alert" className="flex flex-col gap-3 text-sm">
                  <p>
                    Diese Namen sind in Ihrer Kanzlei schon bekannt. Wenn Sie den Mandanten
                    trotzdem anlegen, bleibt die Konfliktprüfung offen, bis Sie sie
                    entscheiden.
                  </p>
                  <ConflictMatches matches={matches} />
                </div>
              ) : null}
              {error ? <FormMessage>{getClientErrorMessage(error)}</FormMessage> : null}
            </>
          }
          onSubmit={handleSubmit}
        />
      </div>
    </>
  )
}
