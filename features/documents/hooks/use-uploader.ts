"use client"

import * as React from "react"
import { useQueryClient } from "@tanstack/react-query"
import { casesKey } from "@/features/cases/lib/query-key"
import { documentsKey, useReadTexts } from "@/features/documents/hooks/use-documents"
import { createUploader, type UploadMeta } from "@/features/documents/lib/uploader"
import { savedSchema } from "@/features/documents/types/document"
import { versionsKey } from "@/features/versions/lib/query-key"

/**
 * Uploads through Uppy instead of Eden, because `fetch` reports no progress.
 * Goes on when the dialog is closed; the text of each file is read afterwards.
 */
export function useUploader(options: { endpoint: string; meta: UploadMeta; maxFiles?: number }) {
  const queryClient = useQueryClient()
  const { mutate: read } = useReadTexts()
  const [uppy] = React.useState(() =>
    createUploader({
      ...options,
      onSaved: (body) => {
        void queryClient.invalidateQueries({ queryKey: documentsKey })
        void queryClient.invalidateQueries({ queryKey: casesKey })
        void queryClient.invalidateQueries({ queryKey: versionsKey })
        const saved = savedSchema.safeParse(body)
        if (saved.success) read([saved.data])
      },
    })
  )
  return uppy
}
