"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { Panel } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Button, buttonVariants } from "@/components/ui/button"
import { AnalysisPanel } from "@/features/ai/components/analysis-panel"
import { DocumentDetailsForm } from "@/features/documents/components/document-details-form"
import { DocumentPreview } from "@/features/documents/components/document-preview"
import { RewriteForm } from "@/features/documents/components/rewrite-form"
import { SharePanel } from "@/features/documents/components/share-panel"
import { TextPanel } from "@/features/documents/components/text-panel"
import { UnreadNotice } from "@/features/documents/components/unread-notice"
import { VersionPanel } from "@/features/documents/components/version-panel"
import { useDeleteDocument, useDocument } from "@/features/documents/hooks/use-documents"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import { documentCategoryLabels, type DocumentDetail } from "@/features/documents/types/document"
import { VersionList } from "@/features/versions/components/version-list"

function DeleteDocument({ document }: { document: DocumentDetail }) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const remove = useDeleteDocument(document.id)
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Löschen
      </Button>
      <ConfirmDialog
        title="Dokument löschen?"
        description="Die Datei wird mit allen Versionen endgültig gelöscht. Unter „Änderungen“ bleiben Bezeichnung und Dateiname erhalten. Bitte beachten Sie die Aufbewahrungspflicht für Handakten (§ 50 BRAO)."
        confirmLabel="Endgültig löschen"
        error={remove.error ? getDocumentErrorMessage(remove.error) : undefined}
        isPending={remove.isPending}
        open={open}
        onOpenChange={setOpen}
        onConfirm={() => remove.mutate(undefined, { onSuccess: () => router.push("/documents") })}
      />
    </>
  )
}

/** One document: preview, versions, sharing and details. */
export function DocumentView({ documentId }: { documentId: string }) {
  const { data, error, isPending } = useDocument(documentId)
  // 0 follows the current version.
  const [chosenVersion, setChosenVersion] = React.useState(0)
  if (!data) {
    return (
      <div className="flex flex-col items-start gap-4">
        {isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Dokument wird geladen …
          </p>
        ) : (
          <FormMessage>{getDocumentErrorMessage(error)}</FormMessage>
        )}
        <TextLink href="/documents">Zurück zu den Dokumenten</TextLink>
      </div>
    )
  }

  const shown =
    data.versions.find(({ number }) => number === chosenVersion) ?? data.versions[0]
  const unread = data.versions
    .filter(({ number, textStatus }) => number === data.currentVersion && textStatus === "pending")
    .map(({ number, fileType }) => ({ id: data.id, version: number, fileType }))
  return (
    <>
      <PageHeading
        title={data.title}
        description={
          <span className="flex flex-wrap gap-x-2">
            {documentCategoryLabels[data.category]}
            {data.clientId ? (
              <TextLink href={`/clients/${data.clientId}?tab=documents`}>{data.clientName}</TextLink>
            ) : null}
            {data.caseId ? (
              <TextLink href={`/cases/${data.caseId}?tab=documents`}>Akte {data.caseReference}</TextLink>
            ) : null}
          </span>
        }
      >
        <Link
          href={`/documents/new?${new URLSearchParams({
            ...(data.clientId ? { client: data.clientId } : {}),
            ...(data.caseId ? { case: data.caseId } : {}),
            reply: data.id,
          })}`}
          className={buttonVariants({ variant: "outline" })}
        >
          Antwort schreiben
        </Link>
        {data.canDelete ? <DeleteDocument document={data} /> : null}
      </PageHeading>
      <div className="mt-7 flex flex-col gap-5">
        <UnreadNotice files={unread} />
        <Panel title={`Vorschau von Version ${shown.number}`}>
          <DocumentPreview documentId={data.id} title={data.title} version={shown} />
        </Panel>
        <AnalysisPanel document={data} />
        <TextPanel document={data} />
        <VersionPanel
          document={data}
          shownVersion={shown.number}
          onShow={setChosenVersion}
        />
        {data.source ? (
          <RewriteForm
            key={data.currentVersion}
            documentId={data.id}
            clientId={data.clientId}
            caseId={data.caseId}
            source={data.source}
            onSaved={() => setChosenVersion(0)}
          />
        ) : null}
        <SharePanel document={data} />
        <DocumentDetailsForm document={data} />
        <VersionList entity="document" entityId={data.id} />
      </div>
    </>
  )
}
