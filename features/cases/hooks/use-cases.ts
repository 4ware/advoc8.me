"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { unwrapCase } from "@/features/cases/lib/case-error"
import { casesKey } from "@/features/cases/lib/query-key"
import type {
  CaseInput,
  CasePortalValues,
  CaseQuery,
  CaseStatusValues,
  CreateCaseValues,
  NoteInput,
  PartyInput,
} from "@/features/cases/types/case"
import { clientsKey } from "@/features/clients/hooks/use-clients"
import { versionsKey } from "@/features/versions/lib/query-key"
import { api } from "@/lib/api"

const cases = api.api.cases
// Colleagues add to cases at any time.
const fresh = { staleTime: 0 } as const

export function useCases(query: CaseQuery, enabled = true) {
  return useQuery({
    queryKey: [...casesKey, "list", query],
    queryFn: () => unwrapCase(cases.get({ query })),
    placeholderData: keepPreviousData,
    enabled,
    ...fresh,
  })
}

export function useCase(id: string) {
  return useQuery({
    queryKey: [...casesKey, "detail", id],
    queryFn: () => unwrapCase(cases({ id }).get()),
    ...fresh,
  })
}

export function useCaseSummary() {
  return useQuery({
    queryKey: [...casesKey, "summary"],
    queryFn: () => unwrapCase(cases.summary.get()),
    ...fresh,
  })
}

function useCaseMutation<T, R>(mutationFn: (values: T) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: casesKey }),
        // Their log, and the conflict check after a new opponent.
        queryClient.invalidateQueries({ queryKey: clientsKey }),
        queryClient.invalidateQueries({ queryKey: versionsKey }),
      ]),
  })
}

export const useCreateCase = () =>
  useCaseMutation((values: CreateCaseValues) => unwrapCase(cases.post(values)))

export const useUpdateCase = (id: string) =>
  useCaseMutation((values: CaseInput) => unwrapCase(cases({ id }).patch(values)))

export const useChangeCaseStatus = (id: string) =>
  useCaseMutation((values: CaseStatusValues) => unwrapCase(cases({ id }).status.post(values)))

export const useChangeCasePortal = (id: string) =>
  useCaseMutation((values: CasePortalValues) => unwrapCase(cases({ id }).portal.put(values)))

/** Changes the party with this id, or adds a new one. */
export const useSaveParty = (id: string, partyId?: string) =>
  useCaseMutation((values: PartyInput) =>
    unwrapCase(
      partyId ? cases({ id }).parties({ partyId }).patch(values) : cases({ id }).parties.post(values)
    )
  )

export const useDeleteParty = (id: string) =>
  useCaseMutation((partyId: string) => unwrapCase(cases({ id }).parties({ partyId }).delete()))

export const useAddNote = (id: string) =>
  useCaseMutation((values: NoteInput) => unwrapCase(cases({ id }).notes.post(values)))

export const useDeleteNote = (id: string) =>
  useCaseMutation((noteId: string) => unwrapCase(cases({ id }).notes({ noteId }).delete()))
