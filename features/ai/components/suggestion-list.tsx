"use client"

import Link from "next/link"
import { FormMessage } from "@/components/form/form-message"
import { TextLink } from "@/components/text-link"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { useDismissSuggestion } from "@/features/ai/hooks/use-ai"
import { getAiErrorMessage } from "@/features/ai/lib/ai-error"
import { getCalculation } from "@/features/ai/lib/suggestion"
import type { Suggestion } from "@/features/ai/types/ai"
import { formatPeriod } from "@/features/tasks/lib/deadline-calculator"
import { formatDate } from "@/lib/format-date"

/** When it is due and why, or what is missing to know it. */
function describeDate({ kind, dueOn, dueTime, eventOn, amount, unit }: Suggestion) {
  const period = amount && unit ? formatPeriod({ amount, unit }) : ""
  if (dueOn) {
    const date = `${kind === "deadline" ? "Fristende" : "Termin"} am ${formatDate(dueOn)}${
      dueTime ? `, ${dueTime} Uhr` : ""
    }`
    return getCalculation({ eventOn, amount, unit })
      ? `${date} (${period} ab ${formatDate(eventOn)})`
      : date
  }
  return period
    ? `${period}, Beginn unbekannt: Bitte das Datum der Zustellung ergänzen.`
    : "Datum unklar: Bitte im Dokument nachsehen."
}

function SuggestionItem({
  suggestion,
  showDocument,
  isPending,
  onDismiss,
}: {
  suggestion: Suggestion
  showDocument: boolean
  isPending: boolean
  onDismiss: () => void
}) {
  const { id, title, kind, status, quote, isQuoteFound, legalBasis } = suggestion
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 border-t px-5 py-3.5 text-sm first:border-t-0">
      <div className="min-w-0 flex-1 basis-72">
        <p className="flex flex-wrap items-center gap-2 font-medium break-words">
          {title}
          <Badge variant="outline">{kind === "deadline" ? "Frist" : "Termin"}</Badge>
          {status === "open" ? <Badge variant="secondary">Ungeprüft</Badge> : null}
        </p>
        <p className="mt-0.5">
          {describeDate(suggestion)}
          {legalBasis ? ` · ${legalBasis}` : ""}
        </p>
        {showDocument ? (
          <p className="mt-0.5 break-words text-muted-foreground">
            <TextLink href={`/documents/${suggestion.documentId}`}>
              {suggestion.documentTitle}
            </TextLink>
            {suggestion.clientName ? ` · ${suggestion.clientName}` : ""}
          </p>
        ) : null}
        {quote ? (
          <blockquote className="mt-1.5 border-l-2 pl-3 break-words text-muted-foreground">
            „{quote}“
          </blockquote>
        ) : null}
        {isQuoteFound ? null : (
          <p className="mt-1 text-destructive">
            Diese Stelle steht so nicht im Text. Bitte besonders genau prüfen.
          </p>
        )}
        {status === "accepted" ? (
          <p className="mt-1 text-muted-foreground">
            Übernommen von {suggestion.decidedBy}.{" "}
            {suggestion.taskId ? (
              <TextLink href={`/tasks/${suggestion.taskId}`}>Eintrag öffnen</TextLink>
            ) : null}
          </p>
        ) : status === "dismissed" ? (
          <p className="mt-1 text-muted-foreground">Verworfen von {suggestion.decidedBy}.</p>
        ) : null}
      </div>
      {status === "open" ? (
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/tasks/new?suggestion=${id}`}
            className={buttonVariants({ size: "sm" })}
            aria-label={`„${title}“ prüfen und eintragen`}
          >
            Prüfen und eintragen
          </Link>
          <Button
            variant="outline"
            size="sm"
            aria-label={`„${title}“ verwerfen`}
            disabled={isPending}
            onClick={onDismiss}
          >
            Verwerfen
          </Button>
        </div>
      ) : null}
    </li>
  )
}

export function SuggestionList({
  suggestions,
  showDocument = false,
}: {
  suggestions: Suggestion[]
  showDocument?: boolean
}) {
  const dismiss = useDismissSuggestion()
  return (
    <>
      <ul>
        {suggestions.map((suggestion) => (
          <SuggestionItem
            key={suggestion.id}
            suggestion={suggestion}
            showDocument={showDocument}
            isPending={dismiss.isPending}
            onDismiss={() => dismiss.mutate(suggestion.id)}
          />
        ))}
      </ul>
      {dismiss.error ? (
        <div className="border-t p-5">
          <FormMessage>{getAiErrorMessage(dismiss.error)}</FormMessage>
        </div>
      ) : null}
    </>
  )
}
