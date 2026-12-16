import { and, asc, eq, ne } from "drizzle-orm"
import { caseStatusLabels, legalAreaLabels, partyRoleLabels } from "@/features/cases/types/case"
import type { Transaction } from "@/features/clients/lib/client-access"
import {
  channelLabels,
  clientStatusLabels,
  clientTypeLabels,
  conflictStatusLabels,
  contactRoleLabels,
  directionLabels,
} from "@/features/clients/types/client"
import { documentCategoryLabels } from "@/features/documents/types/document"
import { formatPeriod, type Calculation } from "@/features/tasks/lib/deadline-calculator"
import { deadlineTypeLabels, taskKindLabels, taskStatusLabels } from "@/features/tasks/types/task"
import type { SnapshotValues } from "@/features/versions/lib/compare-values"
import type { VersionedEntity } from "@/features/versions/types/version"
import {
  caseNote,
  caseParty,
  client,
  clientCommunication,
  clientContact,
  clientOpponent,
  document,
  documentVersion,
  legalCase,
  task,
  user,
} from "@/lib/db/schema"
import { formatDate, formatDateTime } from "@/lib/format-date"

export type Snapshot = {
  organizationId: string
  clientId: string | null
  title: string
  values: SnapshotValues
}

const day = (value: string | null) => value && formatDate(value)
const join = (...parts: string[]) => parts.filter(Boolean).join(", ")
/** Never the name: a document may move on to another client and outlive this one. */
const clientLabel = (number: number | null) => (number ? `Nr. ${number}` : null)

async function readClient(tx: Transaction, id: string): Promise<Snapshot | null> {
  const [found] = await tx
    .select({ row: client, responsible: user.name })
    .from(client)
    .leftJoin(user, eq(user.id, client.responsibleUserId))
    .where(eq(client.id, id))
  if (!found) return null
  const { row, responsible } = found
  const contacts = await tx
    .select()
    .from(clientContact)
    .where(eq(clientContact.clientId, id))
    .orderBy(asc(clientContact.createdAt))
  const opponents = await tx
    .select()
    .from(clientOpponent)
    .where(eq(clientOpponent.clientId, id))
    .orderBy(asc(clientOpponent.createdAt))
  // Portal messages can't be changed or deleted, so they need no versions.
  const communications = await tx
    .select()
    .from(clientCommunication)
    .where(and(eq(clientCommunication.clientId, id), ne(clientCommunication.channel, "portal")))
    .orderBy(asc(clientCommunication.occurredAt))
  return {
    organizationId: row.organizationId,
    clientId: row.id,
    title: row.name,
    values: {
      type: clientTypeLabels[row.type],
      salutation: row.salutation,
      firstName: row.firstName,
      lastName: row.lastName,
      companyName: row.companyName,
      birthDate: day(row.birthDate),
      registerNumber: row.registerNumber,
      taxId: row.taxId,
      email: row.email,
      phone: row.phone,
      street: row.street,
      postalCode: row.postalCode,
      city: row.city,
      country: row.country,
      notes: row.notes,
      responsible,
      status: clientStatusLabels[row.status],
      conflictStatus: conflictStatusLabels[row.conflictStatus],
      privacyNoticeOn: day(row.privacyNoticeOn),
      emailConsentOn: day(row.emailConsentOn),
      endedOn: day(row.endedOn),
      contacts: contacts.map(({ name, role, email, phone, notes }) =>
        join(`${contactRoleLabels[role]}: ${name}`, email, phone, notes)
      ),
      opponents: opponents.map(({ name, note }) => join(name, note)),
      communications: communications.map((entry) =>
        [
          `${formatDateTime(entry.occurredAt.getTime())}, ${channelLabels[entry.channel]}, ${directionLabels[entry.direction]}: ${entry.subject}`,
          entry.content,
        ]
          .filter(Boolean)
          .join("\n")
      ),
    },
  }
}

async function readCase(tx: Transaction, id: string): Promise<Snapshot | null> {
  const [found] = await tx
    .select({ row: legalCase, responsible: user.name })
    .from(legalCase)
    .leftJoin(user, eq(user.id, legalCase.responsibleUserId))
    .where(eq(legalCase.id, id))
  if (!found) return null
  const { row, responsible } = found
  const parties = await tx
    .select()
    .from(caseParty)
    .where(eq(caseParty.caseId, id))
    .orderBy(asc(caseParty.createdAt))
  const notes = await tx
    .select()
    .from(caseNote)
    .where(eq(caseNote.caseId, id))
    .orderBy(asc(caseNote.createdAt))
  return {
    organizationId: row.organizationId,
    clientId: row.clientId,
    title: row.title,
    values: {
      reference: row.reference,
      title: row.title,
      area: legalAreaLabels[row.area],
      description: row.description,
      responsible,
      status: caseStatusLabels[row.status],
      openedOn: day(row.openedOn),
      closedOn: day(row.closedOn),
      portal: row.visibleToClient ? ["Sichtbar", row.clientNote].filter(Boolean).join(": ") : null,
      parties: parties.map(({ role, name, reference, email, phone, address, notes }) =>
        join(`${partyRoleLabels[role]}: ${name}`, reference, email, phone, address, notes)
      ),
      notes: notes.map(({ content, authorName }) => `${authorName}: ${content}`),
    },
  }
}

async function readDocument(tx: Transaction, id: string): Promise<Snapshot | null> {
  const [found] = await tx
    .select({
      row: document,
      fileName: documentVersion.fileName,
      clientNumber: client.number,
      caseReference: legalCase.reference,
    })
    .from(document)
    .leftJoin(
      documentVersion,
      and(
        eq(documentVersion.documentId, document.id),
        eq(documentVersion.number, document.currentVersion)
      )
    )
    .leftJoin(client, eq(client.id, document.clientId))
    .leftJoin(legalCase, eq(legalCase.id, document.caseId))
    .where(eq(document.id, id))
  if (!found) return null
  const { row, fileName, clientNumber, caseReference } = found
  return {
    organizationId: row.organizationId,
    clientId: row.clientId,
    title: row.title,
    values: {
      title: row.title,
      category: documentCategoryLabels[row.category],
      client: clientLabel(clientNumber),
      case: caseReference,
      file: join(`Dateiversion ${row.currentVersion}`, fileName ?? ""),
      shared: row.sharedVersion ? `Dateiversion ${row.sharedVersion}` : null,
    },
  }
}

const describeCalculation = (calculation: Calculation) =>
  `${formatPeriod(calculation)} ab ${formatDate(calculation.eventOn)}`

async function readTask(tx: Transaction, id: string): Promise<Snapshot | null> {
  const [found] = await tx
    .select({
      row: task,
      responsible: user.name,
      clientNumber: client.number,
      caseReference: legalCase.reference,
    })
    .from(task)
    .leftJoin(user, eq(user.id, task.assigneeUserId))
    .leftJoin(client, eq(client.id, task.clientId))
    .leftJoin(legalCase, eq(legalCase.id, task.caseId))
    .where(eq(task.id, id))
  if (!found) return null
  const { row, responsible, clientNumber, caseReference } = found
  const signed = (name: string, at: Date | null) =>
    at && `${name}, ${formatDateTime(at.getTime())}`
  return {
    organizationId: row.organizationId,
    clientId: row.clientId,
    title: row.title,
    values: {
      kind: taskKindLabels[row.kind],
      title: row.title,
      notes: row.notes,
      client: clientLabel(clientNumber),
      case: caseReference,
      responsible,
      dueOn: day(row.dueOn),
      dueTime: row.dueTime,
      reminderOn: day(row.reminderOn),
      deadlineType: row.kind === "deadline" ? deadlineTypeLabels[row.deadlineType] : null,
      legalBasis: row.legalBasis,
      calculation: row.calculation && describeCalculation(row.calculation),
      status: taskStatusLabels[row.status],
      verified: signed(row.verifiedBy, row.verifiedAt),
      closed: signed(row.closedBy, row.closedAt),
      closingNote: row.closingNote,
    },
  }
}

const readers = { client: readClient, case: readCase, document: readDocument, task: readTask }

/** The current state of a record in readable text; null if it doesn't exist. */
export const takeSnapshot = (tx: Transaction, entity: VersionedEntity, id: string) =>
  readers[entity](tx, id)
