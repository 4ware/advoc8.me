"use client"

import * as React from "react"
import { SparklesIcon } from "lucide-react"
import { FormMessage } from "@/components/form/form-message"
import { Panel } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { useAiSettings, useDraft } from "@/features/ai/hooks/use-ai"
import { getAiErrorMessage } from "@/features/ai/lib/ai-error"

/**
 * Writes or revises the text of a document. The result replaces the text in the
 * form and can be taken back; saving stays up to the user.
 */
export function DraftPanel({
  content,
  clientId,
  caseId,
  source = null,
  onDraft,
}: {
  content: string
  clientId: string
  caseId: string
  /** The document that the text answers or refers to. */
  source?: { id: string; title: string } | null
  onDraft: (content: string) => void
}) {
  const id = React.useId()
  const settings = useAiSettings()
  const draft = useDraft()
  const [instruction, setInstruction] = React.useState("")
  const [includeFacts, setIncludeFacts] = React.useState(false)
  const [previous, setPrevious] = React.useState<string | null>(null)
  // What is in the form when the answer arrives, not when it was asked for.
  const latest = React.useRef(content)
  React.useEffect(() => {
    latest.current = content
  }, [content])
  if (!settings.data?.isActive) return null

  const write = () =>
    draft.mutate(
      {
        instruction,
        content,
        clientId,
        caseId,
        includeFacts: includeFacts && Boolean(caseId),
        documentId: source?.id ?? "",
      },
      {
        onSuccess: (result) => {
          setPrevious(latest.current)
          onDraft(result.content)
        },
      }
    )

  return (
    <Panel title="KI-Entwurf">
      <div className="flex flex-col gap-4 p-5">
        {source ? (
          <p className="text-sm break-words">
            Bezieht sich auf das Dokument „{source.title}“. Sein Text geht an den KI-Dienst.
          </p>
        ) : null}
        <Field className="gap-2">
          <FieldLabel htmlFor={`${id}-instruction`}>
            {content.trim() ? "Was soll geändert werden?" : "Was soll geschrieben werden?"}
          </FieldLabel>
          <Textarea
            id={`${id}-instruction`}
            rows={3}
            maxLength={4000}
            placeholder={
              content.trim()
                ? "z. B. kürzer und höflicher formulieren"
                : "z. B. Schreiben an die Gegenseite, Fristverlängerung um zwei Wochen erbitten"
            }
            value={instruction}
            onChange={(event) => setInstruction(event.target.value)}
          />
        </Field>
        {caseId ? (
          <div className="flex items-start gap-3">
            <Checkbox
              id={`${id}-facts`}
              className="mt-0.5"
              checked={includeFacts}
              onCheckedChange={(checked) => setIncludeFacts(checked === true)}
            />
            <label htmlFor={`${id}-facts`} className="text-sm font-medium">
              Sachverhalt der Akte mitgeben
            </label>
          </div>
        ) : null}
        <p className="text-sm text-muted-foreground">
          Ihr Auftrag und der bisherige Text gehen an den KI-Dienst. Name und Anschrift des
          Mandanten setzen wir erst danach ein. Fehlende Angaben sind mit {"{{ergänzen: …}}"}{" "}
          markiert. Bitte prüfen Sie jeden Entwurf, auch genannte Vorschriften.
        </p>
        {draft.error ? <FormMessage>{getAiErrorMessage(draft.error)}</FormMessage> : null}
        {previous !== null && !draft.isPending ? (
          <FormMessage tone="success">Der Entwurf steht im Textfeld.</FormMessage>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 px-4"
            disabled={draft.isPending || !instruction.trim()}
            onClick={write}
          >
            <SparklesIcon />
            {draft.isPending
              ? "Wird geschrieben …"
              : content.trim()
                ? "Text überarbeiten"
                : "Entwurf schreiben"}
          </Button>
          {previous !== null && !draft.isPending ? (
            <Button
              type="button"
              variant="ghost"
              className="h-10 px-4"
              onClick={() => {
                onDraft(previous)
                setPrevious(null)
              }}
            >
              Vorherigen Text zurückholen
            </Button>
          ) : null}
        </div>
      </div>
    </Panel>
  )
}
