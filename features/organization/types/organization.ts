import { z } from "zod"
import { organizationNameSchema } from "@/features/auth/types/auth"

export const organizationInputSchema = z.object({ name: organizationNameSchema })
export type OrganizationInput = z.infer<typeof organizationInputSchema>

export const organizationErrorSchema = z.object({
  code: z.enum(["UNAUTHORIZED", "FORBIDDEN", "FAILED"]),
})
export type OrganizationErrorCode = z.infer<typeof organizationErrorSchema>["code"]
