"use client"

import * as React from "react"
import { UploadIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { ClientPicker } from "@/features/clients/components/client-picker"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { FileUploader } from "@/features/documents/components/file-uploader"
import { useUploader } from "@/features/documents/hooks/use-uploader"
import {
  documentCategories,
  documentCategoryLabels,
} from "@/features/documents/types/document"

function UploadForm({ clientId: initialClientId, onDone }: { clientId?: string; onDone: () => void }) {
  const id = React.useId()
  const [category, setCategory] = React.useState("other")
  const [clientId, setClientId] = React.useState(initialClientId ?? "")
  const uppy = useUploader({ endpoint: "/api/documents", meta: { title: "", category, clientId } })

  return (
    <div className="flex flex-col gap-5">
      <Field className="gap-2">
        <FieldLabel htmlFor={`${id}-category`}>Art</FieldLabel>
        <NativeSelect
          id={`${id}-category`}
          className="w-full"
          value={category}
          onChange={(event) => {
            setCategory(event.target.value)
            uppy.setMeta({ category: event.target.value })
          }}
        >
          {documentCategories.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {documentCategoryLabels[value]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      {initialClientId ? null : (
        <ClientPicker
          initialName=""
          value={clientId}
          onChange={(value) => {
            setClientId(value)
            uppy.setMeta({ clientId: value })
          }}
        />
      )}
      <FileUploader uppy={uppy} onDone={onDone} />
    </div>
  )
}

export function UploadDialog({ clientId }: { clientId?: string }) {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <Button variant="outline" className="h-10 px-4" onClick={() => setOpen(true)}>
        <UploadIcon />
        Hochladen
      </Button>
      <FormDialog
        title="Dokumente hochladen"
        description="Jede Datei wird ein eigenes Dokument. Auch Scans werden durchsuchbar."
        open={open}
        onOpenChange={setOpen}
      >
        <UploadForm clientId={clientId} onDone={() => setOpen(false)} />
      </FormDialog>
    </>
  )
}
