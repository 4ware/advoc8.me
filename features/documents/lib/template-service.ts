import { and, asc, eq } from "drizzle-orm"
import type { Staff } from "@/features/clients/lib/client-access"
import { toClientInput } from "@/features/clients/lib/client-service"
import { getToday } from "@/features/clients/lib/retention"
import { DocumentError } from "@/features/documents/lib/document-error"
import { fillPlaceholders, getPlaceholderValues } from "@/features/documents/lib/placeholders"
import type { Template, TemplateInput } from "@/features/documents/types/document"
import type { Database } from "@/lib/db"
import {
  caseParty,
  client,
  clientOpponent,
  documentTemplate,
  legalCase,
  organization,
} from "@/lib/db/schema"

export async function listTemplates(db: Database, staff: Staff): Promise<Template[]> {
  const rows = await db
    .select()
    .from(documentTemplate)
    .where(eq(documentTemplate.organizationId, staff.organizationId))
    .orderBy(asc(documentTemplate.title))
  return rows.map(({ id, title, category, content, updatedBy, updatedAt }) => ({
    id,
    title,
    category,
    content,
    updatedBy,
    updatedAt: updatedAt.getTime(),
  }))
}

export async function createTemplate(db: Database, staff: Staff, values: TemplateInput) {
  const [created] = await db
    .insert(documentTemplate)
    .values({ ...values, organizationId: staff.organizationId, updatedBy: staff.name })
    .returning({ id: documentTemplate.id })
  return created
}

const isOwn = (staff: Staff, templateId: string) =>
  and(
    eq(documentTemplate.id, templateId),
    eq(documentTemplate.organizationId, staff.organizationId)
  )

export async function updateTemplate(
  db: Database,
  staff: Staff,
  templateId: string,
  values: TemplateInput
) {
  const updated = await db
    .update(documentTemplate)
    .set({ ...values, updatedBy: staff.name, updatedAt: new Date() })
    .where(isOwn(staff, templateId))
    .returning({ id: documentTemplate.id })
  if (!updated.length) throw new DocumentError("NOT_FOUND")
}

export async function deleteTemplate(db: Database, staff: Staff, templateId: string) {
  const deleted = await db
    .delete(documentTemplate)
    .where(isOwn(staff, templateId))
    .returning({ id: documentTemplate.id })
  if (!deleted.length) throw new DocumentError("NOT_FOUND")
}

/** Puts the data of the client, Kanzlei and user into a text. */
export async function fillText(
  db: Database,
  staff: Staff,
  { content, clientId, caseId }: { content: string; clientId: string; caseId: string }
) {
  const [[{ name: organizationName }], [row], opponents, [found], parties] = await Promise.all([
    db
      .select({ name: organization.name })
      .from(organization)
      .where(eq(organization.id, staff.organizationId)),
    db
      .select()
      .from(client)
      .where(and(eq(client.id, clientId), eq(client.organizationId, staff.organizationId))),
    db
      .select({ name: clientOpponent.name })
      .from(clientOpponent)
      .innerJoin(client, eq(client.id, clientOpponent.clientId))
      .where(and(eq(client.id, clientId), eq(client.organizationId, staff.organizationId)))
      .orderBy(asc(clientOpponent.createdAt)),
    db
      .select()
      .from(legalCase)
      .where(
        and(
          eq(legalCase.id, caseId),
          eq(legalCase.clientId, clientId),
          eq(legalCase.organizationId, staff.organizationId)
        )
      ),
    db
      .select()
      .from(caseParty)
      .where(eq(caseParty.caseId, caseId))
      .orderBy(asc(caseParty.createdAt)),
  ])
  if ((clientId && !row) || (caseId && !found)) throw new DocumentError("INVALID_REFERENCE")
  const values = getPlaceholderValues({
    client: row
      ? {
          name: row.name,
          number: row.number,
          data: toClientInput(row),
          opponents: opponents.map(({ name }) => name),
        }
      : null,
    legalCase: found
      ? {
          reference: found.reference,
          title: found.title,
          opponents: parties.filter(({ role }) => role === "opponent").map(({ name }) => name),
          court: parties.find(({ role }) => role === "court") ?? null,
        }
      : null,
    organizationName,
    userName: staff.name,
    today: getToday(),
  })
  return { content: fillPlaceholders(content, values) }
}
