import { z } from "zod"
import { invoiceKinds } from "@/features/billing/types/billing"
import { caseStatuses, legalAreas } from "@/features/cases/types/case"
import { channels, directions } from "@/features/clients/types/client"
import { sharedDocumentSchema, uploadSchema } from "@/features/documents/types/document"
import { portalIntakeSchema } from "@/features/intake/types/intake"

export const portalMessageSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(1, { error: "Bitte geben Sie einen Betreff ein." })
    .max(200, { error: "Bitte höchstens 200 Zeichen eingeben." }),
  content: z
    .string()
    .trim()
    .min(1, { error: "Bitte geben Sie eine Nachricht ein." })
    .max(10000, { error: "Bitte höchstens 10000 Zeichen eingeben." }),
})
export type PortalMessageValues = z.infer<typeof portalMessageSchema>

export const portalAcceptSchema = z.object({
  accessId: z.string().min(1),
  token: z.string().min(1),
})
export type PortalAcceptValues = z.infer<typeof portalAcceptSchema>

/** `caseId` is one of the released cases, or empty. */
export const portalUploadSchema = uploadSchema.pick({ file: true, title: true, caseId: true })
export type PortalUploadValues = z.infer<typeof portalUploadSchema>

export const portalReadSchema = z.object({ ids: z.array(z.string()).min(1).max(1000) })

export const portalCaseSchema = z.object({
  id: z.string(),
  reference: z.string(),
  title: z.string(),
  area: z.enum(legalAreas),
  status: z.enum(caseStatuses),
  responsible: z.string().nullable(),
  openedOn: z.string(),
  closedOn: z.string().nullable(),
  /** What the Kanzlei wrote for the client. */
  note: z.string(),
  noteAt: z.number().nullable(),
})
export type PortalCase = z.infer<typeof portalCaseSchema>

/** Amounts are cents. */
export const portalInvoiceSchema = z.object({
  id: z.string(),
  number: z.string(),
  kind: z.enum(invoiceKinds),
  state: z.enum(["open", "overdue", "paid", "credit", "settled", "cancelled", "cancellation"]),
  issuedOn: z.string(),
  dueOn: z.string().nullable(),
  due: z.number(),
  received: z.number(),
  open: z.number(),
  file: sharedDocumentSchema,
})
export type PortalInvoice = z.infer<typeof portalInvoiceSchema>

/** What a client sees of one Kanzlei that looks after them. */
export const portalClientSchema = z.object({
  clientId: z.string(),
  organizationName: z.string(),
  number: z.number(),
  name: z.string(),
  responsible: z.string().nullable(),
  email: z.string(),
  phone: z.string(),
  address: z.string(),
  cases: z.array(portalCaseSchema),
  documents: z.array(sharedDocumentSchema),
  invoices: z.array(portalInvoiceSchema),
  /** What the Kanzlei has asked the client to fill in. */
  intake: portalIntakeSchema.nullable(),
  communications: z.array(
    z.object({
      id: z.string(),
      channel: z.enum(channels),
      direction: z.enum(directions),
      occurredAt: z.number(),
      subject: z.string(),
      content: z.string(),
      authorName: z.string(),
      isUnread: z.boolean(),
    })
  ),
})
export type PortalClient = z.infer<typeof portalClientSchema>
export const portalSchema = z.array(portalClientSchema)
