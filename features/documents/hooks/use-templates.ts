"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { unwrapDocument } from "@/features/documents/lib/document-error"
import type { TemplateInput } from "@/features/documents/types/document"
import { api } from "@/lib/api"

const templatesKey = ["document-templates"]
const templates = api.api["document-templates"]

export function useTemplates() {
  return useQuery({
    queryKey: templatesKey,
    queryFn: () => unwrapDocument(templates.get()),
    staleTime: 0,
  })
}

function useTemplateMutation<T, R>(mutationFn: (values: T) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: templatesKey }),
  })
}

/** Changes the template with this id, or adds a new one. */
export const useSaveTemplate = (id?: string) =>
  useTemplateMutation(async (values: TemplateInput) => {
    if (id) await unwrapDocument(templates({ id }).patch(values))
    else await unwrapDocument(templates.post(values))
  })

export const useDeleteTemplate = (id: string) =>
  useTemplateMutation(() => unwrapDocument(templates({ id }).delete()))

export function useFillPlaceholders() {
  return useMutation({
    mutationFn: (values: { content: string; clientId: string; caseId: string }) =>
      unwrapDocument(templates.fill.post(values)),
  })
}
