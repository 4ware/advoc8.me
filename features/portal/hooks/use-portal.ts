"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { authClient } from "@/features/auth/lib/auth-client"
import { unwrapAuth } from "@/features/auth/lib/auth-error"
import type { JoinValues } from "@/features/auth/types/auth"
import { unwrapClient } from "@/features/clients/lib/client-error"
import { createUploader } from "@/features/documents/lib/uploader"
import type { SharedDocument } from "@/features/documents/types/document"
import type { IntakeData } from "@/features/intake/types/intake"
import type { PortalAcceptValues, PortalMessageValues } from "@/features/portal/types/portal"
import { api } from "@/lib/api"
import { downloadFile } from "@/lib/download-file"
import { downloadJson } from "@/lib/download-json"

const portalKey = ["portal"]
const portal = api.api.portal

export function usePortal() {
  return useQuery({
    queryKey: portalKey,
    queryFn: () => unwrapClient(portal.get()),
    // New messages should be there on every visit.
    staleTime: 0,
  })
}

export function useSendMessage(clientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: PortalMessageValues) =>
      unwrapClient(portal({ clientId }).messages.post(values)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: portalKey }),
  })
}

export function useMarkRead(clientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) =>
      unwrapClient(portal({ clientId }).messages.read.post({ ids })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: portalKey }),
  })
}

export function useSubmitIntake(clientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: IntakeData) => unwrapClient(portal({ clientId }).intake.post(values)),
    // Also after an error: the Kanzlei may have withdrawn it.
    onSettled: () => queryClient.invalidateQueries({ queryKey: portalKey }),
  })
}

/** Uploads for the Kanzlei, through Uppy because `fetch` reports no progress. */
export function usePortalUploader(clientId: string) {
  const queryClient = useQueryClient()
  const [uppy] = React.useState(() =>
    createUploader({
      endpoint: `/api/portal/${clientId}/documents`,
      meta: { title: "", caseId: "" },
      maxFiles: 20,
      onSaved: () => void queryClient.invalidateQueries({ queryKey: portalKey }),
    })
  )
  return uppy
}

export function useDownloadSharedDocument(clientId: string) {
  return useMutation({
    mutationFn: async ({ id, fileName, fileType }: SharedDocument) =>
      downloadFile(
        fileName,
        await unwrapClient(portal({ clientId }).documents({ documentId: id }).file.get()),
        fileType
      ),
  })
}

export function useExportOwnData(clientId: string) {
  return useMutation({
    mutationFn: async () => {
      const { fileName, data } = await unwrapClient(portal({ clientId }).export.post())
      downloadJson(fileName, data)
    },
  })
}

const accept = (values: PortalAcceptValues) => unwrapClient(portal.accept.post(values))

export function useAcceptPortalInvitation() {
  return useMutation({ mutationFn: accept })
}

/** Creates the account, logs in and opens the portal. */
export function useJoinPortal() {
  return useMutation({
    mutationFn: async ({
      email,
      name,
      password,
      accessId,
      token,
    }: JoinValues & PortalAcceptValues & { email: string }) => {
      // Our own additions to Better Auth's signup, handled in `lib/auth.ts`.
      const body = { email, name, password, portalAccessId: accessId, portalToken: token }
      await unwrapAuth(authClient.signUp.email(body))
      await unwrapAuth(authClient.signIn.email({ email, password }))
      await accept({ accessId, token })
    },
  })
}
