import { z } from "zod"
import { legalAreas } from "@/features/cases/types/case"
import { clientInputSchema } from "@/features/clients/types/client"

/** Waiting for the client, waiting for the Kanzlei, taken over. */
export const intakeStatuses = ["requested", "submitted", "accepted"] as const
export type IntakeStatus = (typeof intakeStatuses)[number]
export const intakeStatusLabels: Record<IntakeStatus, string> = {
  requested: "Wartet auf den Mandanten",
  submitted: "Zur Prüfung",
  accepted: "Übernommen",
}

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Bitte höchstens ${max} Zeichen eingeben.` })

const { shape } = clientInputSchema
const contactFields = {
  type: shape.type,
  salutation: shape.salutation,
  firstName: shape.firstName,
  lastName: shape.lastName,
  companyName: shape.companyName,
  birthDate: shape.birthDate,
  registerNumber: shape.registerNumber,
  taxId: shape.taxId,
  email: shape.email,
  phone: shape.phone,
  street: shape.street,
  postalCode: shape.postalCode,
  city: shape.city,
  country: shape.country,
}

export type IntakeContact = z.infer<z.ZodObject<typeof contactFields>>

/** What the client fills in. */
export const intakeDataSchema = z
  .object({
    ...contactFields,
    area: z.enum(legalAreas),
    subject: text(200).min(1, { error: "Bitte nennen Sie Ihr Anliegen in wenigen Worten." }),
    description: text(8000).min(1, { error: "Bitte schildern Sie, was passiert ist." }),
    /** One name per line, for the conflict check. */
    opponents: text(2000).refine(
      (value) => value.split("\n").every((line) => line.trim().length <= 200),
      { error: "Bitte geben Sie jeden Namen in einer eigenen Zeile ein." }
    ),
    /** Free text: only the Kanzlei enters deadlines. */
    deadlines: text(500),
    insurance: text(200),
    emailConsent: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (value.type === "person" && !value.lastName) {
      ctx.addIssue({
        code: "custom",
        path: ["lastName"],
        message: "Bitte geben Sie den Nachnamen ein.",
      })
    }
    if (value.type === "company" && !value.companyName) {
      ctx.addIssue({
        code: "custom",
        path: ["companyName"],
        message: "Bitte geben Sie den Firmennamen ein.",
      })
    }
  })
export type IntakeData = z.infer<typeof intakeDataSchema>

export const intakeNoteSchema = z.object({ note: text(1000) })
export type IntakeNoteValues = z.infer<typeof intakeNoteSchema>

export const intakeReturnSchema = z.object({
  note: text(1000).min(1, { error: "Bitte schreiben Sie, was noch fehlt." }),
})

export const intakeAcceptSchema = z.object({
  /** Opens a case from the description, too. */
  withCase: z.boolean(),
})
export type IntakeAcceptValues = z.infer<typeof intakeAcceptSchema>

// Answers of the API. Points in time are milliseconds.

/** Stored answers were checked when they came in. */
const storedDataSchema = z.custom<IntakeData>().meta({ type: "object" })

export const intakeSchema = z.object({
  id: z.string(),
  status: z.enum(intakeStatuses),
  /** What the Kanzlei has asked for, shown to the client. */
  note: z.string(),
  data: storedDataSchema.nullable(),
  requestedBy: z.string(),
  createdAt: z.number(),
  submittedBy: z.string(),
  submittedAt: z.number().nullable(),
  acceptedBy: z.string(),
  acceptedAt: z.number().nullable(),
})
export type Intake = z.infer<typeof intakeSchema>
export const intakeListSchema = z.array(intakeSchema)

export const intakeAcceptedSchema = z.object({ caseId: z.string().nullable() })

/** The open intake as the client sees it, filled with what is known already. */
export const portalIntakeSchema = z.object({
  status: z.enum(["requested", "submitted"]),
  note: z.string(),
  data: storedDataSchema,
  submittedAt: z.number().nullable(),
})
export type PortalIntake = z.infer<typeof portalIntakeSchema>
