/**
 * Owners and admins manage the team. `isAdmin` belongs to the user account, so
 * the role in this Kanzlei must agree; both are always changed together.
 */
export function canManageTeam({ role, isAdmin }: { role: string; isAdmin: boolean }) {
  return role === "owner" || (role === "admin" && isAdmin)
}
