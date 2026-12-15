import { createHmac, timingSafeEqual } from "node:crypto"

/**
 * Proves that someone opened the invitation email. The invitation's id alone
 * doesn't: whoever sends the invitation gets to see it too.
 */
export function createInvitationToken(secret: string, invitationId: string) {
  return createHmac("sha256", secret).update(`invitation:${invitationId}`).digest("base64url")
}

export function isInvitationToken(secret: string, invitationId: string, token: string) {
  const expected = Buffer.from(createInvitationToken(secret, invitationId))
  const actual = Buffer.from(token)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
