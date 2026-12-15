import { z } from "zod"
import { channels, directions } from "@/features/clients/types/client"
import { sharedDocumentSchema } from "@/features/documents/types/document"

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
  documents: z.array(sharedDocumentSchema),
  communications: z.array(
    z.object({
      id: z.string(),
      channel: z.enum(channels),
      direction: z.enum(directions),
      occurredAt: z.number(),
      subject: z.string(),
      content: z.string(),
      authorName: z.string(),
    })
  ),
})
export type PortalClient = z.infer<typeof portalClientSchema>
export const portalSchema = z.array(portalClientSchema)
