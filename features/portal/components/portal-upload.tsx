"use client"

import * as React from "react"
import { UploadIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { FormDialog } from "@/features/clients/components/form-dialog"
import { FileUploader } from "@/features/documents/components/file-uploader"
import { usePortalUploader } from "@/features/portal/hooks/use-portal"
import type { PortalClient } from "@/features/portal/types/portal"

function UploadForm({ client, onDone }: { client: PortalClient; onDone: () => void }) {
  const id = React.useId()
  const uppy = usePortalUploader(client.clientId)
  const [caseId, setCaseId] = React.useState("")
  const cases = client.cases.filter(({ status }) => status !== "closed")
  return (
    <div className="flex flex-col gap-5">
      {cases.length ? (
        <Field className="gap-2">
          <FieldLabel htmlFor={id}>Gehört zu</FieldLabel>
          <NativeSelect
            id={id}
            className="w-full"
            value={caseId}
            onChange={(event) => {
              setCaseId(event.target.value)
              uppy.setMeta({ caseId: event.target.value })
            }}
          >
            <NativeSelectOption value="">Keiner bestimmten Angelegenheit</NativeSelectOption>
            {cases.map(({ id: value, title, reference }) => (
              <NativeSelectOption key={value} value={value}>
                {title} ({reference})
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
      <FileUploader uppy={uppy} onDone={onDone} />
    </div>
  )
}

export function PortalUpload({ client }: { client: PortalClient }) {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <UploadIcon />
        Hochladen
      </Button>
      <FormDialog
        title="Unterlagen hochladen"
        description="Nur Ihre Kanzlei sieht die Dateien. Hochgeladenes kann nur sie wieder löschen."
        open={open}
        onOpenChange={setOpen}
      >
        <UploadForm client={client} onDone={() => setOpen(false)} />
      </FormDialog>
    </>
  )
}
