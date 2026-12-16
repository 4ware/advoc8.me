"use client"

import { Panel, PanelEmpty } from "@/components/panel"
import { TextLink } from "@/components/text-link"
import { IntakeAnswers } from "@/features/intake/components/intake-answers"
import { IntakeForm } from "@/features/intake/components/intake-form"
import { useSubmitIntake } from "@/features/portal/hooks/use-portal"
import { portalHref } from "@/features/portal/lib/tabs"
import type { PortalClient } from "@/features/portal/types/portal"
import { formatDateTime } from "@/lib/format-date"

/** Fills in what the Kanzlei has asked for, or shows what was sent. */
export function PortalIntake({ client }: { client: PortalClient }) {
  const submit = useSubmitIntake(client.clientId)
  const { intake } = client
  const documents = portalHref(client.clientId, "documents")

  if (!intake) {
    return (
      <Panel title="Mandatsaufnahme">
        <PanelEmpty>Zurzeit braucht Ihre Kanzlei keine Angaben von Ihnen.</PanelEmpty>
      </Panel>
    )
  }
  if (intake.status === "submitted") {
    return (
      <Panel title="Mandatsaufnahme">
        <div role="status" className="border-b px-5 py-4 text-sm">
          <p>
            Ihre Angaben sind bei der Kanzlei
            {intake.submittedAt ? `, gesendet am ${formatDateTime(intake.submittedAt)}` : ""}. Sie
            meldet sich, wenn noch etwas fehlt.
          </p>
          <p className="mt-2">
            Haben Sie Unterlagen dazu? <TextLink href={documents}>Dokumente hochladen</TextLink>
          </p>
        </div>
        <IntakeAnswers data={intake.data} />
      </Panel>
    )
  }
  return (
    <div className="flex flex-col gap-5">
      {intake.note ? (
        <Panel title="Hinweis Ihrer Kanzlei">
          <p className="px-5 py-4 text-sm break-words whitespace-pre-line">{intake.note}</p>
        </Panel>
      ) : null}
      <p className="text-sm text-muted-foreground">
        Mit diesen Angaben prüft die Kanzlei, ob sie Sie vertreten kann. Ein Mandat kommt erst
        zustande, wenn die Kanzlei es annimmt.
      </p>
      <IntakeForm
        defaultValues={intake.data}
        error={submit.error}
        onSubmit={(values) =>
          submit.mutateAsync(values).then(
            () => {},
            () => {} // Shown through `submit.error`.
          )
        }
      />
    </div>
  )
}
