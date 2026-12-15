"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { PageHeading } from "@/components/page-heading"
import { Panel } from "@/components/panel"
import { OrganizationRatesPanel } from "@/features/billing/components/organization-rates"
import { BillingSettingsPanel } from "@/features/billing/components/settings-form"
import { useUpdateOrganization } from "@/features/organization/hooks/use-organization"
import { getOrganizationErrorMessage } from "@/features/organization/lib/organization-error"
import { organizationInputSchema } from "@/features/organization/types/organization"
import { useAppForm } from "@/hooks/use-app-form"

function NameForm({ name }: { name: string }) {
  const update = useUpdateOrganization()
  const router = useRouter()
  const form = useAppForm({
    defaultValues: { name },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: organizationInputSchema },
    onSubmit: async ({ value }) => {
      try {
        await update.mutateAsync(organizationInputSchema.parse(value))
      } catch {
        return // Shown through `update.error`.
      }
      // The sidebar shows the name, too.
      router.refresh()
    },
  })
  return (
    <form
      noValidate
      className="flex flex-col gap-5 p-5"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.AppField name="name">
        {(field) => <field.TextField label="Kanzleiname" autoComplete="organization" />}
      </form.AppField>
      <p className="text-sm text-muted-foreground">
        Steht auch auf neuen Briefen und Rechnungen. Gestellte Rechnungen bleiben unverändert.
      </p>
      {update.error ? (
        <FormMessage>{getOrganizationErrorMessage(update.error)}</FormMessage>
      ) : update.isSuccess ? (
        <FormMessage tone="success">Der Name ist gespeichert.</FormMessage>
      ) : null}
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-4">Namen speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

/** Name, rates and invoice details of the Kanzlei. */
export function OrganizationView({ name, canManage }: { name: string; canManage: boolean }) {
  return (
    <>
      <PageHeading title="Kanzlei" description="Name, Stundensätze und Rechnungsangaben." />
      <div className="mt-7 flex max-w-3xl flex-col gap-5">
        {canManage ? (
          <>
            <Panel title="Name">
              <NameForm name={name} />
            </Panel>
            <OrganizationRatesPanel />
            <BillingSettingsPanel />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nur Inhaber und Administration können die Kanzlei bearbeiten.
          </p>
        )}
      </div>
    </>
  )
}
