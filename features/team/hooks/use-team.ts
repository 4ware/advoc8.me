"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { unwrapTeam } from "@/features/team/lib/team-error"
import type { InviteMemberValues, UpdateMemberValues } from "@/features/team/types/team"
import { api } from "@/lib/api"

const teamKey = ["team"]

export function useTeam() {
  return useQuery({ queryKey: teamKey, queryFn: () => unwrapTeam(api.api.team.get()) })
}

function useTeamMutation<T>(mutationFn: (values: T) => Promise<unknown>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: teamKey }),
  })
}

export const useInviteMember = () =>
  useTeamMutation((values: InviteMemberValues) =>
    unwrapTeam(api.api.team.invitations.post(values))
  )

export const useResendInvitation = () =>
  useTeamMutation((id: string) => unwrapTeam(api.api.team.invitations({ id }).resend.post()))

export const useWithdrawInvitation = () =>
  useTeamMutation((id: string) => unwrapTeam(api.api.team.invitations({ id }).delete()))

export const useUpdateMember = () =>
  useTeamMutation(({ id, ...values }: UpdateMemberValues & { id: string }) =>
    unwrapTeam(api.api.team.members({ id }).patch(values))
  )

export const useRemoveMember = () =>
  useTeamMutation((id: string) => unwrapTeam(api.api.team.members({ id }).delete()))
