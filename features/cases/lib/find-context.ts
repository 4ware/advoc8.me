import { findCaseLabel } from "@/features/cases/lib/case-access"
import { findClientName } from "@/features/clients/lib/client-access"
import type { Database } from "@/lib/db"

const nothing = { clientId: "", clientName: "", caseId: "" }

/** What a new entry starts with: `?case=` or `?client=` from the address. */
export async function findContext(
  db: Database,
  organizationId: string,
  params: Record<string, string | string[] | undefined>
) {
  if (typeof params.case === "string") {
    const found = await findCaseLabel(db, organizationId, params.case)
    if (found) return { clientId: found.clientId, clientName: found.clientName, caseId: found.id }
  }
  if (typeof params.client === "string") {
    const clientName = await findClientName(db, organizationId, params.client)
    if (clientName !== null) return { clientId: params.client, clientName, caseId: "" }
  }
  return nothing
}
