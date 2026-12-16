"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { unwrapClient } from "@/features/clients/lib/client-error"
import type {
  ClientInput,
  ClientListQuery,
  CommunicationInput,
  ConflictDecision,
  ConflictSearch,
  ContactInput,
  CreateClientValues,
  OpponentInput,
  PortalInviteValues,
  StatusInput,
} from "@/features/clients/types/client"
import { versionsKey } from "@/features/versions/lib/query-key"
import { api } from "@/lib/api"
import { downloadJson } from "@/lib/download-json"

export const clientsKey = ["clients"]
const clients = api.api.clients

export function useClients(query: ClientListQuery) {
  return useQuery({
    queryKey: [...clientsKey, "list", query],
    queryFn: () => unwrapClient(clients.get({ query })),
    placeholderData: keepPreviousData,
  })
}

export function useClient(id: string) {
  return useQuery({
    queryKey: [...clientsKey, "detail", id],
    queryFn: () => unwrapClient(clients({ id }).get()),
    // Colleagues and the client add to it at any time.
    staleTime: 0,
  })
}

export function useActivity(id: string) {
  return useQuery({
    queryKey: [...clientsKey, "activity", id],
    queryFn: () => unwrapClient(clients({ id }).activity.get()),
    staleTime: 0,
  })
}

export function useColleagues() {
  return useQuery({
    queryKey: [...clientsKey, "colleagues"],
    queryFn: () => unwrapClient(clients.colleagues.get()),
  })
}

export function usePortalNews() {
  return useQuery({
    queryKey: [...clientsKey, "portal-news"],
    queryFn: () => unwrapClient(clients["portal-news"].get()),
    staleTime: 0,
  })
}

export function useConflictSearch() {
  return useMutation({
    mutationFn: (search: ConflictSearch) =>
      unwrapClient(clients.conflicts.search.post(search)),
  })
}

function useClientMutation<T, R>(mutationFn: (values: T) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: clientsKey }),
        queryClient.invalidateQueries({ queryKey: versionsKey }),
      ]),
  })
}

export const useCreateClient = () =>
  useClientMutation((values: CreateClientValues) => unwrapClient(clients.post(values)))

export const useUpdateClient = (id: string) =>
  useClientMutation((values: ClientInput) => unwrapClient(clients({ id }).patch(values)))

export const useChangeStatus = (id: string) =>
  useClientMutation((values: StatusInput) => unwrapClient(clients({ id }).status.post(values)))

export function useDeleteClient(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => unwrapClient(clients({ id }).delete()),
    // Its page is still open and would ask for the deleted client again.
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: [...clientsKey, "detail", id] })
      queryClient.removeQueries({ queryKey: [...clientsKey, "activity", id] })
      return queryClient.invalidateQueries({ queryKey: [...clientsKey, "list"] })
    },
  })
}

export const useExportClient = (id: string) =>
  useClientMutation(async () => {
    const { fileName, data } = await unwrapClient(clients({ id }).export.post())
    downloadJson(fileName, data)
  })

export const useSaveContact = (id: string, contactId?: string) =>
  useClientMutation((values: ContactInput) => {
    const { contacts } = clients({ id })
    return unwrapClient(
      contactId ? contacts({ entryId: contactId }).patch(values) : contacts.post(values)
    )
  })

export const useDeleteContact = (id: string) =>
  useClientMutation((entryId: string) =>
    unwrapClient(clients({ id }).contacts({ entryId }).delete())
  )

export const useAddCommunication = (id: string) =>
  useClientMutation((values: CommunicationInput) =>
    unwrapClient(clients({ id }).communications.post(values))
  )

export const useMarkMessageRead = (id: string) =>
  useClientMutation((entryId: string) =>
    unwrapClient(clients({ id }).communications({ entryId }).read.post())
  )

export const useDeleteCommunication = (id: string) =>
  useClientMutation((entryId: string) =>
    unwrapClient(clients({ id }).communications({ entryId }).delete())
  )

export const useAddOpponent = (id: string) =>
  useClientMutation((values: OpponentInput) =>
    unwrapClient(clients({ id }).opponents.post(values))
  )

export const useDeleteOpponent = (id: string) =>
  useClientMutation((entryId: string) =>
    unwrapClient(clients({ id }).opponents({ entryId }).delete())
  )

export const useRunConflictCheck = (id: string) =>
  useClientMutation(() => unwrapClient(clients({ id })["conflict-check"].post()))

export const useDecideConflict = (id: string) =>
  useClientMutation((values: ConflictDecision) =>
    unwrapClient(clients({ id })["conflict-decision"].post(values))
  )

export const useInviteToPortal = (id: string) =>
  useClientMutation((values: PortalInviteValues) =>
    unwrapClient(clients({ id }).portal.post(values))
  )

export const useResendPortalInvitation = (id: string) =>
  useClientMutation((entryId: string) =>
    unwrapClient(clients({ id }).portal({ entryId }).resend.post())
  )

export const useRevokePortalAccess = (id: string) =>
  useClientMutation((entryId: string) =>
    unwrapClient(clients({ id }).portal({ entryId }).delete())
  )
