"use client"

import Dashboard from "@uppy/react/dashboard"
import { useUppyEvent, useUppyState } from "@uppy/react"
import { useTheme } from "next-themes"
import { FormMessage } from "@/components/form/form-message"
import type { Uploader } from "@/features/documents/lib/uploader"
import "@uppy/core/css/style.min.css"
import "@uppy/dashboard/css/style.min.css"

/** Choosing, dropping and uploading files with progress. */
export function FileUploader({ uppy, onDone }: { uppy: Uploader; onDone: () => void }) {
  const { resolvedTheme } = useTheme()
  const files = useUppyState(uppy, (state) => state.files)
  // Files that failed stay, to be tried again.
  useUppyEvent(uppy, "complete", ({ failed }) => {
    if (!failed?.length) onDone()
  })
  return (
    <div className="flex flex-col gap-3 [--uppy-font-family:var(--font-sans)] [&_.uppy-StatusBar-actionBtn--upload]:bg-primary! [&_.uppy-StatusBar-actionBtn--upload]:text-primary-foreground!">
      <Dashboard
        uppy={uppy}
        width="100%"
        height={280}
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        proudlyDisplayPoweredByUppy={false}
      />
      {/* Uppy hides its own note in dialogs. */}
      <p className="text-xs text-muted-foreground">
        PDF, Word, Excel, ODT, JPG, PNG oder TXT, je höchstens 25 MB
      </p>
      {Object.values(files).map((file) =>
        file.error ? (
          <FormMessage key={file.id}>
            {file.name}: {file.error}
          </FormMessage>
        ) : null
      )}
    </div>
  )
}
