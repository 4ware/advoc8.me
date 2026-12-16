"use client"

import { FormMessage } from "@/components/form/form-message"
import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { Button } from "@/components/ui/button"
import { SuggestionList } from "@/features/ai/components/suggestion-list"
import {
  useAiSettings,
  useAnalyzeDocument,
  useDocumentAnalysis,
  useIsAnalyzing,
} from "@/features/ai/hooks/use-ai"
import { getAiErrorMessage } from "@/features/ai/lib/ai-error"
import type { Analysis } from "@/features/ai/types/ai"
import { useUpdateDocument } from "@/features/documents/hooks/use-documents"
import { getDocumentErrorMessage } from "@/features/documents/lib/document-error"
import { documentCategoryLabels, type DocumentDetail } from "@/features/documents/types/document"
import { formatDateTime } from "@/lib/format-date"

/** Offers the recognized category and title as long as they differ. */
function Classification({ document, analysis }: { document: DocumentDetail; analysis: Analysis }) {
  const update = useUpdateDocument(document.id)
  const apply = (changes: Partial<Pick<DocumentDetail, "title" | "category">>) => {
    const { title, category, clientId, caseId } = document
    update.mutate({ title, category, clientId, caseId, ...changes })
  }
  return (
    <dl className="grid gap-4 border-b p-5 text-sm sm:grid-cols-2">
      <div className="min-w-0">
        <dt className="text-muted-foreground">Erkannte Art</dt>
        <dd className="mt-0.5 flex flex-wrap items-center gap-2">
          {documentCategoryLabels[analysis.category]}
          {analysis.category === document.category ? null : (
            <Button
              variant="outline"
              size="sm"
              aria-label={`Art „${documentCategoryLabels[analysis.category]}“ übernehmen`}
              disabled={update.isPending}
              onClick={() => apply({ category: analysis.category })}
            >
              Übernehmen
            </Button>
          )}
        </dd>
      </div>
      <div className="min-w-0">
        <dt className="text-muted-foreground">Vorgeschlagene Bezeichnung</dt>
        <dd className="mt-0.5 flex flex-wrap items-center gap-2 break-words">
          {analysis.title}
          {analysis.title === document.title ? null : (
            <Button
              variant="outline"
              size="sm"
              aria-label={`Bezeichnung „${analysis.title}“ übernehmen`}
              disabled={update.isPending}
              onClick={() => apply({ title: analysis.title })}
            >
              Übernehmen
            </Button>
          )}
        </dd>
      </div>
      {update.error ? (
        <div className="sm:col-span-2">
          <FormMessage>{getDocumentErrorMessage(update.error)}</FormMessage>
        </div>
      ) : null}
    </dl>
  )
}

/** Summary, category and suggested dates of a document, all to be checked. */
export function AnalysisPanel({ document }: { document: DocumentDetail }) {
  const settings = useAiSettings()
  const { data, error } = useDocumentAnalysis(document.id)
  const analyze = useAnalyzeDocument(document.id)
  const isAnalyzing = useIsAnalyzing(document.id)
  const { textStatus } = document.versions.find(
    ({ number }) => number === document.currentVersion
  )!
  const isActive = settings.data?.isActive ?? false
  const analysis = data?.analysis ?? null
  const suggestions = data?.suggestions ?? []

  const problem = error ?? settings.error ?? analyze.error
  // Nothing to show and no way to change that.
  if (!problem && !isActive && !analysis && !suggestions.length && !settings.data?.canManage) {
    return null
  }
  const canAnalyze = isActive && (textStatus === "done" || textStatus === "partial")
  return (
    <Panel
      title="KI-Auswertung"
      action={
        canAnalyze ? (
          <Button
            variant="outline"
            size="sm"
            disabled={isAnalyzing}
            onClick={() => analyze.mutate(undefined)}
          >
            {isAnalyzing ? "Wird ausgewertet …" : analysis ? "Neu auswerten" : "Auswerten"}
          </Button>
        ) : null
      }
    >
      {problem ? (
        <div className="border-b p-5 last:border-b-0">
          <FormMessage>{getAiErrorMessage(problem)}</FormMessage>
        </div>
      ) : null}
      {analysis ? (
        <>
          <div className="flex flex-col gap-3 border-b p-5 text-sm">
            <p className="break-words whitespace-pre-line">{analysis.summary}</p>
            {analysis.keyPoints.length ? (
              <ul className="list-disc pl-5">
                {analysis.keyPoints.map((point) => (
                  <li key={point} className="break-words">
                    {point}
                  </li>
                ))}
              </ul>
            ) : null}
            {analysis.isPartial ? (
              <p className="text-destructive">
                Das Dokument ist sehr lang. Ausgewertet wurde nur der Anfang.
              </p>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Von einer KI erstellt ({analysis.model}), {formatDateTime(analysis.createdAt)},{" "}
              {analysis.createdBy}. Kann Fehler enthalten, bitte am Original prüfen.
            </p>
          </div>
          <Classification document={document} analysis={analysis} />
        </>
      ) : data && !suggestions.length ? (
        <PanelEmpty>
          {!isActive ? (
            <>
              Die KI ist ausgeschaltet.{" "}
              <TextLink href="/automation">Einstellungen öffnen</TextLink>
            </>
          ) : textStatus === "pending" ? (
            "Bitte lesen Sie zuerst den Text des Dokuments."
          ) : textStatus === "empty" ? (
            "In diesem Dokument wurde kein Text gefunden."
          ) : (
            "Noch nicht ausgewertet."
          )}
        </PanelEmpty>
      ) : null}
      {suggestions.length ? (
        <SuggestionList suggestions={suggestions} />
      ) : analysis ? (
        <PanelEmpty>
          Keine Fristen oder Termine erkannt. Das ist keine Entwarnung: Bitte prüfen Sie das
          Dokument selbst.
        </PanelEmpty>
      ) : null}
    </Panel>
  )
}
