export type DashboardSection =
  | "overview"
  | "cases"
  | "clients"
  | "calendar"
  | "documents"

export type Workspace = {
  id: string
  name: string
  role: string
  /** Owners and admins; decides whether the team is shown. */
  canManageTeam: boolean
}
