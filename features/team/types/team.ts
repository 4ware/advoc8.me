import { z } from "zod"
import { emailSchema } from "@/features/auth/types/auth"

export const memberPositions = ["lawyer", "employee", "trainee"] as const
export const memberPositionSchema = z.enum(memberPositions, {
  error: "Bitte wählen Sie eine Position.",
})
export type MemberPosition = z.infer<typeof memberPositionSchema>

export const positionLabels: Record<MemberPosition, string> = {
  lawyer: "Anwalt",
  employee: "Mitarbeiter",
  trainee: "Referendar",
}

export const teamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  position: memberPositionSchema,
  isOwner: z.boolean(),
  isAdmin: z.boolean(),
  /** Whether this is the user asking. */
  isSelf: z.boolean(),
})
export type TeamMember = z.infer<typeof teamMemberSchema>

export const teamInvitationSchema = z.object({
  id: z.string(),
  email: z.string(),
  position: memberPositionSchema,
  isAdmin: z.boolean(),
  /** Milliseconds, because Eden turns date strings into `Date` objects. */
  expiresAt: z.number(),
  expired: z.boolean(),
})
export type TeamInvitation = z.infer<typeof teamInvitationSchema>

export const teamSchema = z.object({
  members: z.array(teamMemberSchema),
  invitations: z.array(teamInvitationSchema),
})
export type Team = z.infer<typeof teamSchema>

export const inviteMemberSchema = z.object({
  email: emailSchema,
  position: memberPositionSchema,
  isAdmin: z.boolean(),
})
export type InviteMemberValues = z.infer<typeof inviteMemberSchema>

export const updateMemberSchema = z.object({
  position: memberPositionSchema,
  isAdmin: z.boolean(),
})
export type UpdateMemberValues = z.infer<typeof updateMemberSchema>

export const teamErrorCodes = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "ALREADY_MEMBER",
  "ALREADY_INVITED",
  "INVITATION_LIMIT",
  "OWNER_PROTECTED",
  "OWN_ACCOUNT",
  "FAILED",
] as const
export const teamErrorSchema = z.object({ code: z.enum(teamErrorCodes) })
export type TeamErrorCode = (typeof teamErrorCodes)[number]
