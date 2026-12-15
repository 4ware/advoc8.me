"use client"

import { useMutation } from "@tanstack/react-query"
import { authClient } from "@/features/auth/lib/auth-client"
import { unwrapAuth } from "@/features/auth/lib/auth-error"
import type {
  ChangePasswordValues,
  EmailOnlyValues,
  UserNameValues,
} from "@/features/auth/types/auth"

export function useUpdateName() {
  return useMutation({
    mutationFn: ({ name }: UserNameValues) => unwrapAuth(authClient.updateUser({ name })),
  })
}

export function useChangeEmail() {
  return useMutation({
    mutationFn: ({ email }: EmailOnlyValues) =>
      // The links in the emails get their own targets, see `auth-emails.tsx`.
      unwrapAuth(authClient.changeEmail({ newEmail: email, callbackURL: "/profile" })),
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: ({ currentPassword, password }: ChangePasswordValues) =>
      unwrapAuth(
        authClient.changePassword({
          currentPassword,
          newPassword: password,
          revokeOtherSessions: true,
        })
      ),
  })
}
