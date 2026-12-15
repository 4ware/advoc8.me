"use client"

import { FormMessage } from "@/components/form/form-message"
import { ClientForm } from "@/features/clients/components/client-form"
import { useUpdateClient } from "@/features/clients/hooks/use-clients"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { clientInputSchema, type ClientDetail } from "@/features/clients/types/client"

export function ClientMasterData({ client }: { client: ClientDetail }) {
  const update = useUpdateClient(client.id)
  return (
    <ClientForm
      defaultValues={client.data}
      submitLabel="Änderungen speichern"
      message={
        update.error ? (
          <FormMessage>{getClientErrorMessage(update.error)}</FormMessage>
        ) : update.isSuccess ? (
          <FormMessage tone="success">Die Stammdaten sind gespeichert.</FormMessage>
        ) : null
      }
      onSubmit={(values) =>
        update.mutateAsync(clientInputSchema.parse(values)).then(
          () => {},
          () => {} // Shown through `update.error`.
        )
      }
    />
  )
}
