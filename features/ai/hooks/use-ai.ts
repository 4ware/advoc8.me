"use client"

import {
  queryOptions,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"
import { unwrapAi } from "@/features/ai/lib/ai-error"
import { aiKey } from "@/features/ai/lib/query-key"
import type { AiSettingsInput, DraftInput } from "@/features/ai/types/ai"
import { casesKey } from "@/features/cases/lib/query-key"
import type { TaskInput } from "@/features/tasks/types/task"
import { versionsKey } from "@/features/versions/lib/query-key"
import { api } from "@/lib/api"

const ai = api.api.ai

const settingsOptions = queryOptions({
  queryKey: [...aiKey, "settings"],
  queryFn: () => unwrapAi(ai.settings.get()),
})
export const useAiSettings = () => useQuery(settingsOptions)

export const useDocumentAnalysis = (documentId: string) =>
  useQuery({
    queryKey: [...aiKey, "document", documentId],
    queryFn: () => unwrapAi(ai.documents({ id: documentId }).get()),
    staleTime: 0,
  })

export const useSuggestions = () =>
  useQuery({
    queryKey: [...aiKey, "suggestions"],
    queryFn: () => unwrapAi(ai.suggestions.get()),
    staleTime: 0,
    refetchOnWindowFocus: true,
  })

/** An evaluation can change the category, and a category can start workflows. */
const refresh = (queryClient: QueryClient) =>
  Promise.all(
    [aiKey, ["documents"], ["tasks"], casesKey, versionsKey].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey })
    )
  )

function useAiMutation<T, R>(mutationFn: (values: T) => Promise<R>, key?: unknown[]) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: key,
    mutationFn,
    onSettled: () => refresh(queryClient),
  })
}

export const useSaveAiSettings = () =>
  useAiMutation((values: AiSettingsInput) => unwrapAi(ai.settings.put(values)))

const analyzeKey = (documentId: string) => [...aiKey, "analyze", documentId]
const analyze = (documentId: string) =>
  unwrapAi(ai.documents({ id: documentId }).analyze.post())

export const useAnalyzeDocument = (documentId: string) =>
  useAiMutation(() => analyze(documentId), analyzeKey(documentId))

/** Also true while it runs by itself after the text was read. */
export const useIsAnalyzing = (documentId: string) =>
  useIsMutating({ mutationKey: analyzeKey(documentId) }) > 0

/**
 * Evaluates a document whose text was just read, if the Kanzlei wants that.
 * An error stays visible on the document, which then has no result yet.
 */
export async function analyzeIfWanted(queryClient: QueryClient, documentId: string) {
  try {
    const { isActive, autoAnalyze } = await queryClient.fetchQuery({
      ...settingsOptions,
      staleTime: 60_000,
    })
    if (!isActive || !autoAnalyze) return
    await queryClient
      .getMutationCache()
      .build(queryClient, {
        mutationKey: analyzeKey(documentId),
        mutationFn: () => analyze(documentId),
      })
      .execute(undefined)
    await refresh(queryClient)
  } catch (error) {
    console.error("Document could not be evaluated", error)
  }
}

export const useAcceptSuggestion = (id: string) =>
  useAiMutation((values: TaskInput) => unwrapAi(ai.suggestions({ id }).accept.post(values)))

export const useDismissSuggestion = () =>
  useAiMutation((id: string) => unwrapAi(ai.suggestions({ id }).dismiss.post()))

export const useDraft = () =>
  useMutation({ mutationFn: (values: DraftInput) => unwrapAi(ai.draft.post(values)) })
