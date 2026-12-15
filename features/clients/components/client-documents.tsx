"use client"

import type { ClientDetail } from "@/features/clients/types/client"
import { DocumentActions } from "@/features/documents/components/document-actions"
import { DocumentList } from "@/features/documents/components/document-list"

/** The client's file. */
export function ClientDocuments({ client }: { client: ClientDetail }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        <DocumentActions clientId={client.id} />
      </div>
      <DocumentList clientId={client.id} />
    </div>
  )
}
