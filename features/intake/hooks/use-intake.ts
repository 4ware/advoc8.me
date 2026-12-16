"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { casesKey } from "@/features/cases/lib/query-key"
import { unwrapClient } from "@/features/clients/lib/client-error"
import { clientsKey } from "@/features/clients/hooks/use-clients"
import type { IntakeAcceptValues, IntakeNoteValues } from "@/features/intake/types/intake"
import { versionsKey } from "@/features/versions/lib/query-key"
import { api } from "@/lib/api"

const intakeKey = ["intake"]
const intake = api.api.intake

export function useIntakes(clientId: string) {
  return useQuery({
    queryKey: [...intakeKey, clientId],
    queryFn: () => unwrapClient(intake({ clientId }).get()),
    // The client answers at any time.
    staleTime: 0,
  })
}

function useIntakeMutation<T, R>(mutationFn: (values: T) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    // Also after an error: the other side may have been faster.
    onSettled: () =>
      Promise.all(
        [intakeKey, clientsKey, casesKey, versionsKey].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey })
        )
      ),
  })
}

export const useRequestIntake = (clientId: string) =>
  useIntakeMutation((values: IntakeNoteValues) =>
    unwrapClient(intake({ clientId }).post(values))
  )

export const useReturnIntake = (clientId: string) =>
  useIntakeMutation((values: IntakeNoteValues) =>
    unwrapClient(intake({ clientId }).return.post(values))
  )

export const useWithdrawIntake = (clientId: string) =>
  useIntakeMutation(() => unwrapClient(intake({ clientId }).delete()))

export const useAcceptIntake = (clientId: string) =>
  useIntakeMutation((values: IntakeAcceptValues) =>
    unwrapClient(intake({ clientId }).accept.post(values))
  )
