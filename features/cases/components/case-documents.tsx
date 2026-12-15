"use client"

import { LinkDocuments } from "@/features/cases/components/link-documents"
import type { CaseDetail } from "@/features/cases/types/case"
import { DocumentActions } from "@/features/documents/components/document-actions"
import { DocumentList } from "@/features/documents/components/document-list"

export function CaseDocuments({ item }: { item: CaseDetail }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        <LinkDocuments caseId={item.id} />
        <DocumentActions clientId={item.clientId} caseId={item.id} />
      </div>
      <DocumentList caseId={item.id} />
    </div>
  )
}
