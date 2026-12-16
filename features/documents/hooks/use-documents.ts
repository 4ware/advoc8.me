"use client"

import {
  keepPreviousData,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"
import { analyzeIfWanted } from "@/features/ai/hooks/use-ai"
import { casesKey } from "@/features/cases/lib/query-key"
import { unwrapDocument } from "@/features/documents/lib/document-error"
import { readText } from "@/features/documents/lib/read-text"
import type {
  DocumentInput,
  DocumentQuery,
  FileType,
  GenerateValues,
  GenerateVersionValues,
  ShareValues,
} from "@/features/documents/types/document"
import { versionsKey } from "@/features/versions/lib/query-key"
import { api } from "@/lib/api"
import { downloadFile } from "@/lib/download-file"

export const documentsKey = ["documents"]
const documents = api.api.documents

export function useDocuments(query: DocumentQuery) {
  return useQuery({
    queryKey: [...documentsKey, "list", query],
    queryFn: () => unwrapDocument(documents.get({ query })),
    placeholderData: keepPreviousData,
    staleTime: 0,
  })
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: [...documentsKey, "detail", id],
    queryFn: () => unwrapDocument(documents({ id }).get()),
    staleTime: 0,
  })
}

const getFile = (id: string, version: number) =>
  unwrapDocument(documents({ id }).versions({ version }).file.get())

/** The content of a version, which never changes. */
export function useDocumentFile(id: string, version: number, enabled: boolean) {
  return useQuery({
    queryKey: ["document-files", id, version],
    queryFn: () => getFile(id, version),
    enabled,
    staleTime: Infinity,
    gcTime: 60_000,
  })
}

export function useDocumentText(id: string, version: number, enabled: boolean) {
  return useQuery({
    queryKey: [...documentsKey, "text", id, version],
    queryFn: () => unwrapDocument(documents({ id }).versions({ version }).text.get()),
    enabled,
  })
}

export function useDownload(id: string) {
  return useMutation({
    mutationFn: async (version: { number: number; fileName: string; fileType: FileType }) =>
      downloadFile(version.fileName, await getFile(id, version.number), version.fileType),
  })
}

type Unread = { id: string; version: number; fileType: FileType }
const readKey = ["read-text"]

/** Reads files one after the other; what fails stays marked as unread. */
async function readFiles(queryClient: QueryClient, files: Unread[]) {
  let failed = 0
  for (const { id, version, fileType } of files) {
    let isRead = false
    try {
      const text = await readText(fileType, await getFile(id, version))
      await unwrapDocument(documents({ id }).versions({ version }).text.put({ text }))
      isRead = text.trim() !== ""
    } catch (error) {
      console.error("Text could not be read", error)
      failed++
    }
    await queryClient.invalidateQueries({ queryKey: documentsKey })
    if (isRead) await analyzeIfWanted(queryClient, id)
  }
  if (failed) throw new Error("Some files could not be read")
}

/** Goes on in the background when the user opens another page. */
export function useReadTexts() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: readKey,
    // One after the other, also for several uploads.
    scope: { id: "read-text" },
    mutationFn: (files: Unread[]) => readFiles(queryClient, files),
  })
}

export const useIsReading = () => useIsMutating({ mutationKey: readKey }) > 0

function useDocumentMutation<T, R>(mutationFn: (values: T) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: documentsKey }),
        queryClient.invalidateQueries({ queryKey: casesKey }),
        queryClient.invalidateQueries({ queryKey: versionsKey }),
      ]),
  })
}

export const useGenerateDocument = () =>
  useDocumentMutation((values: GenerateValues) =>
    unwrapDocument(documents.generate.post(values))
  )

export const useGenerateVersion = (id: string) =>
  useDocumentMutation((values: GenerateVersionValues) =>
    unwrapDocument(documents({ id }).versions.generate.post(values))
  )

export const useRestoreVersion = (id: string) =>
  useDocumentMutation((version: number) =>
    unwrapDocument(documents({ id }).versions({ version }).restore.post())
  )

export const useUpdateDocument = (id: string) =>
  useDocumentMutation((values: DocumentInput) => unwrapDocument(documents({ id }).patch(values)))

/** Puts a document into a case, or takes it out with an empty id. */
export const useLinkDocument = () =>
  useDocumentMutation(({ id, caseId }: { id: string; caseId: string }) =>
    unwrapDocument(documents({ id }).case.put({ caseId }))
  )

export const useShareDocument = (id: string) =>
  useDocumentMutation((values: ShareValues) => unwrapDocument(documents({ id }).share.post(values)))

export const useUnshareDocument = (id: string) =>
  useDocumentMutation(() => unwrapDocument(documents({ id }).share.delete()))

export function useDeleteDocument(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => unwrapDocument(documents({ id }).delete()),
    // Its page is still open and would ask for the deleted document again.
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: [...documentsKey, "detail", id] })
      return queryClient.invalidateQueries({ queryKey: [...documentsKey, "list"] })
    },
  })
}
