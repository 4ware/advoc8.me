"use client"

import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { SuggestionList } from "@/features/ai/components/suggestion-list"
import { useSuggestions } from "@/features/ai/hooks/use-ai"
import { getAiErrorMessage } from "@/features/ai/lib/ai-error"

/** For the dashboard: dates from documents that someone still has to check. */
export function SuggestionsPanel() {
  const { data, error } = useSuggestions()
  if (!error && !data?.total) return null
  return (
    <Panel title="Fristvorschläge zur Prüfung">
      {error ? (
        <div className="p-5">
          <FormMessage>{getAiErrorMessage(error)}</FormMessage>
        </div>
      ) : data ? (
        <>
          <SuggestionList suggestions={data.suggestions} showDocument />
          {data.total > data.suggestions.length ? (
            <p className="border-t px-5 py-3.5 text-sm">
              Gezeigt werden die ältesten {data.suggestions.length} von {data.total} Vorschlägen.
            </p>
          ) : null}
        </>
      ) : null}
    </Panel>
  )
}
