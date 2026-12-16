import { z } from "zod"
import { legalAreas } from "@/features/cases/types/case"
import { documentCategories } from "@/features/documents/types/document"

export const workflowTriggers = [
  "client-accepted",
  "case-opened",
  "case-closed",
  "document-filed",
  "client-upload",
  "intake-submitted",
] as const
export type WorkflowTrigger = (typeof workflowTriggers)[number]
export const workflowTriggerLabels: Record<WorkflowTrigger, string> = {
  "client-accepted": "Mandat angenommen",
  "case-opened": "Akte angelegt",
  "case-closed": "Akte abgeschlossen",
  "document-filed": "Dokument abgelegt oder neu eingeordnet",
  "client-upload": "Mandant lädt ein Dokument hoch",
  "intake-submitted": "Mandant sendet die Mandatsaufnahme",
}

/** Deadlines are left out on purpose: those need a person who checks them. */
export const workflowTaskKinds = ["task", "follow-up"] as const

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Bitte höchstens ${max} Zeichen eingeben.` })

export const workflowStepSchema = z.object({
  kind: z.enum(workflowTaskKinds),
  title: text(200).min(1, { error: "Bitte geben Sie eine Bezeichnung ein." }),
  days: z.coerce
    .number({ error: "Bitte geben Sie eine Zahl ein." })
    .int({ error: "Bitte geben Sie eine ganze Zahl ein." })
    .min(0, { error: "Bitte geben Sie mindestens 0 ein." })
    .max(730, { error: "Bitte geben Sie höchstens 730 ein." }),
  /** Empty: whoever is responsible for the case or client, or has set it off. */
  assigneeUserId: z.string(),
})
export type WorkflowStep = z.output<typeof workflowStepSchema>

export const workflowInputSchema = z.object({
  name: text(100).min(1, { error: "Bitte geben Sie einen Namen ein." }),
  trigger: z.enum(workflowTriggers),
  /** Only cases of this area, or empty for all. */
  area: z.union([z.literal(""), z.enum(legalAreas)]),
  /** Only documents of this category, or empty for all. */
  category: z.union([z.literal(""), z.enum(documentCategories)]),
  enabled: z.boolean(),
  steps: z
    .array(workflowStepSchema)
    .min(1, { error: "Ein Workflow braucht mindestens eine Aufgabe." })
    .max(20, { error: "Möglich sind höchstens 20 Aufgaben." }),
})
export type WorkflowInput = z.output<typeof workflowInputSchema>

/** Conditions that a trigger knows. */
export const hasArea = (trigger: WorkflowTrigger) =>
  trigger === "case-opened" || trigger === "case-closed"
export const hasCategory = (trigger: WorkflowTrigger) => trigger === "document-filed"

export const workflowSchema = workflowInputSchema.extend({
  id: z.string(),
  updatedBy: z.string(),
  runs: z.number(),
  lastRunAt: z.number().nullable(),
})
export type Workflow = z.output<typeof workflowSchema>
export const workflowListSchema = z.object({
  workflows: z.array(workflowSchema),
  canManage: z.boolean(),
})

const step = (title: string, days: number, kind: WorkflowStep["kind"] = "task") => ({
  kind,
  title,
  days,
  assigneeUserId: "",
})
export const emptyStep: WorkflowStep = step("", 0)
export const emptyWorkflow: WorkflowInput = {
  name: "",
  trigger: "case-opened",
  area: "",
  category: "",
  enabled: true,
  steps: [emptyStep],
}

/** Starting points that every Kanzlei adapts to its own way of working. */
export const workflowExamples: WorkflowInput[] = [
  {
    ...emptyWorkflow,
    name: "Gerichtspost prüfen",
    trigger: "document-filed",
    category: "court",
    steps: [step("Gerichtspost auf Fristen prüfen", 0), step("Mandant über Gerichtspost informieren", 2)],
  },
  {
    ...emptyWorkflow,
    name: "Neue Akte",
    steps: [
      step("Vollmacht einholen", 2),
      step("Eingangsbestätigung an den Mandanten", 1),
      step("Sachstand prüfen", 30, "follow-up"),
    ],
  },
  {
    ...emptyWorkflow,
    name: "Akte abgeschlossen",
    trigger: "case-closed",
    steps: [step("Schlussrechnung prüfen", 3), step("Unterlagen zurückgeben", 14)],
  },
]

export const workflowErrorCodes = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "INVALID_REFERENCE",
  "FAILED",
] as const
export type WorkflowErrorCode = (typeof workflowErrorCodes)[number]
export const workflowErrorSchema = z.object({ code: z.enum(workflowErrorCodes) })
