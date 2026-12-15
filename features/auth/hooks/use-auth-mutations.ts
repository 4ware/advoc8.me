"use client"

import { useMutation } from "@tanstack/react-query"
import { authClient } from "@/features/auth/lib/auth-client"
import { unwrapAuth } from "@/features/auth/lib/auth-error"
import type {
  EmailOnlyValues,
  JoinValues,
  LoginValues,
  SignupValues,
} from "@/features/auth/types/auth"

// The links in our emails return here, see `app/(auth)/`.
const VERIFIED_URL = "/verify-email"
const RESET_URL = "/reset-password"

export function useLogin() {
  return useMutation({
    mutationFn: ({ email, password }: LoginValues) =>
      unwrapAuth(
        authClient.signIn.email({ email, password, callbackURL: VERIFIED_URL })
      ),
  })
}

export function useSignup() {
  return useMutation({
    mutationFn: ({ organizationName, name, email, password }: SignupValues) => {
      // `organizationName` is our own addition, handled in `lib/auth.ts`.
      const body = { organizationName, name, email, password, callbackURL: VERIFIED_URL }
      return unwrapAuth(authClient.signUp.email(body))
    },
  })
}

/** Signs up through an invitation; the link already proved the address. */
export function useJoin() {
  return useMutation({
    mutationFn: async ({
      email,
      name,
      password,
      invitationId,
      invitationToken,
    }: JoinValues & { email: string; invitationId: string; invitationToken: string }) => {
      const body = { email, name, password, invitationId, invitationToken }
      await unwrapAuth(authClient.signUp.email(body))
      await unwrapAuth(authClient.signIn.email({ email, password }))
    },
  })
}

export function useAcceptInvitation() {
  return useMutation({
    mutationFn: (invitationId: string) =>
      unwrapAuth(authClient.organization.acceptInvitation({ invitationId })),
  })
}

export function useResendVerification() {
  return useMutation({
    mutationFn: ({ email }: EmailOnlyValues) =>
      unwrapAuth(authClient.sendVerificationEmail({ email, callbackURL: VERIFIED_URL })),
  })
}

export function useRequestPasswordReset() {
  return useMutation({
    mutationFn: ({ email }: EmailOnlyValues) =>
      unwrapAuth(authClient.requestPasswordReset({ email, redirectTo: RESET_URL })),
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: ({ token, password }: { token: string; password: string }) =>
      unwrapAuth(authClient.resetPassword({ token, newPassword: password })),
  })
}

export function useLogout() {
  return useMutation({ mutationFn: () => unwrapAuth(authClient.signOut()) })
}
