"use client"

import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { TextLink } from "@/components/text-link"
import { CaseForm } from "@/features/cases/components/case-form"
import { useCreateCase } from "@/features/cases/hooks/use-cases"
import { getCaseErrorMessage } from "@/features/cases/lib/case-error"
import { getToday } from "@/features/clients/lib/retention"

export function NewCase({
  clientId,
  clientName,
  currentUserId,
}: {
  clientId: string
  clientName: string
  currentUserId: string
}) {
  const router = useRouter()
  const create = useCreateCase()
  return (
    <>
      <PageHeading
        title="Akte anlegen"
        description={<TextLink href="/cases">Zurück zu allen Akten</TextLink>}
      />
      <p className="mt-5 text-sm text-muted-foreground">
        Das Aktenzeichen wird beim Speichern fortlaufend vergeben.
      </p>
      <div className="mt-5">
        <CaseForm
          isNew
          defaultValues={{
            title: "",
            area: "civil",
            description: "",
            responsibleUserId: currentUserId,
            openedOn: getToday(),
          }}
          clientId={clientId}
          clientName={clientName}
          submitLabel="Akte anlegen"
          message={
            create.error ? <FormMessage>{getCaseErrorMessage(create.error)}</FormMessage> : null
          }
          onSubmit={async (values) => {
            try {
              const { id } = await create.mutateAsync(values)
              router.push(`/cases/${id}`)
            } catch {
              // Shown through `create.error`.
            }
          }}
        />
      </div>
    </>
  )
}
