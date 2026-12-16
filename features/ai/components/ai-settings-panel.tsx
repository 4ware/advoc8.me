"use client"

import { revalidateLogic } from "@tanstack/react-form"
import { FieldError } from "@/components/ui/field"
import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { useAiSettings, useSaveAiSettings } from "@/features/ai/hooks/use-ai"
import { getAiErrorMessage } from "@/features/ai/lib/ai-error"
import {
  aiSettingsInputSchema,
  DAILY_AI_LIMIT,
  type AiSettings,
} from "@/features/ai/types/ai"
import { useAppForm } from "@/hooks/use-app-form"
import { formatDate } from "@/lib/format-date"

function SettingsForm({ settings }: { settings: AiSettings }) {
  const save = useSaveAiSettings()
  const form = useAppForm({
    defaultValues: {
      enabled: settings.enabled,
      confirmed: settings.enabled,
      autoAnalyze: settings.autoAnalyze,
      autoCategory: settings.autoCategory,
    },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: aiSettingsInputSchema },
    onSubmit: ({ value }) =>
      save.mutateAsync(aiSettingsInputSchema.parse(value)).then(
        () => {},
        () => {} // Shown through `save.error`.
      ),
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
      <div className="flex flex-col gap-2 text-sm">
        <p>
          Die KI fasst Dokumente zusammen, erkennt ihre Art, schlägt Fristen zur Prüfung vor und
          hilft beim Schreiben. Sie trägt keine Fristen ein und verschickt nichts.
        </p>
        <p className="text-muted-foreground">
          Dafür geht der Text an Mistral AI (Frankreich), zur Verarbeitung in der EU. Die
          Texterkennung selbst läuft weiterhin in Ihrem Browser.
        </p>
      </div>
      {settings.isConfigured ? null : (
        <FormMessage>
          Auf diesem Server fehlt noch der Zugang zum KI-Dienst. Die Einstellungen gelten, sobald
          er eingerichtet ist.
        </FormMessage>
      )}
      <form.AppField name="enabled">
        {(field) => <field.CheckboxField label="KI für die Kanzlei einschalten" />}
      </form.AppField>
      <form.Subscribe selector={(state) => state.values.enabled}>
        {(enabled) =>
          enabled ? (
            <>
              <form.AppField name="confirmed">
                {(field) => (
                  <div className="flex flex-col gap-1.5">
                    <field.CheckboxField
                      label="Die Voraussetzungen sind erfüllt"
                      description="Mit dem KI-Dienst bestehen ein Vertrag zur Auftragsverarbeitung und eine Verpflichtung zur Verschwiegenheit (§ 43e BRAO), und die Datenschutzhinweise nennen ihn."
                    />
                    <FieldError
                      errors={field.state.meta.errors.map((error) => ({ message: error?.message }))}
                    />
                  </div>
                )}
              </form.AppField>
              <form.AppField name="autoAnalyze">
                {(field) => (
                  <field.CheckboxField
                    label="Dokumente automatisch auswerten"
                    description="Sobald ihr Text gelesen wurde. Sonst starten Sie die Auswertung am Dokument."
                  />
                )}
              </form.AppField>
              <form.AppField name="autoCategory">
                {(field) => (
                  <field.CheckboxField
                    label="Erkannte Art automatisch eintragen"
                    description="Nur bei Dokumenten der Art „Sonstiges“. Workflows für diese Art starten dann von selbst."
                  />
                )}
              </form.AppField>
            </>
          ) : null
        }
      </form.Subscribe>
      <p className="text-sm text-muted-foreground">
        Anfragen heute: {settings.requestsToday} von höchstens {DAILY_AI_LIMIT}.
        {settings.enabled && settings.confirmedAt
          ? ` Eingeschaltet von ${settings.confirmedBy} am ${formatDate(settings.confirmedAt)}.`
          : ""}
      </p>
      {save.error ? (
        <FormMessage>{getAiErrorMessage(save.error)}</FormMessage>
      ) : save.isSuccess ? (
        <FormMessage tone="success">Die Einstellungen sind gespeichert.</FormMessage>
      ) : null}
      <form.AppForm>
        <form.SubmitButton className="w-auto self-start px-4">
          Einstellungen speichern
        </form.SubmitButton>
      </form.AppForm>
    </form>
  )
}

export function AiSettingsPanel() {
  const { data, error } = useAiSettings()
  return (
    <Panel title="KI-Unterstützung">
      {data ? (
        <SettingsForm settings={data} />
      ) : (
        <div className="p-5">
          {error ? (
            <FormMessage>{getAiErrorMessage(error)}</FormMessage>
          ) : (
            <p role="status" className="text-sm text-muted-foreground">
              Einstellungen werden geladen …
            </p>
          )}
        </div>
      )}
    </Panel>
  )
}
