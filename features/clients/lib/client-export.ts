import { describeBilling } from "@/features/billing/lib/describe-billing"
import { describeCases } from "@/features/cases/lib/case-service"
import { logAction, type Staff } from "@/features/clients/lib/client-access"
import { getClient } from "@/features/clients/lib/client-service"
import { ClientError } from "@/features/clients/lib/client-error"
import { getToday } from "@/features/clients/lib/retention"
import {
  channelLabels,
  clientStatusLabels,
  clientTypeLabels,
  contactRoleLabels,
  directionLabels,
  type ClientInput,
  type DataExport,
} from "@/features/clients/types/client"
import { describeDocuments } from "@/features/documents/lib/document-service"
import { describeIntakes } from "@/features/intake/lib/intake-service"
import { listTasks } from "@/features/tasks/lib/task-service"
import { taskKindLabels, taskStatusLabels } from "@/features/tasks/types/task"
import { describeVersions } from "@/features/versions/lib/version-service"
import type { Database } from "@/lib/db"

type Contact = Omit<
  ClientInput,
  "notes" | "responsibleUserId" | "privacyNoticeOn" | "emailConsentOn"
>

export function describeContact(data: Contact) {
  return {
    Art: clientTypeLabels[data.type],
    Anrede: data.salutation,
    Vorname: data.firstName,
    Nachname: data.lastName,
    Firma: data.companyName,
    Geburtsdatum: data.birthDate,
    Registernummer: data.registerNumber,
    Steuernummer: data.taxId,
    "E-Mail": data.email,
    Telefon: data.phone,
    Straße: data.street,
    Postleitzahl: data.postalCode,
    Ort: data.city,
    Land: data.country,
  }
}

/** The client's own details with German names, as they appear in an export. */
export function describeClientData(data: ClientInput) {
  return {
    ...describeContact(data),
    "Datenschutzhinweise erhalten am": data.privacyNoticeOn,
    "Einwilligung E-Mail-Kommunikation am": data.emailConsentOn,
  }
}

export function describeCommunication(entry: {
  occurredAt: number
  channel: keyof typeof channelLabels
  direction: keyof typeof directionLabels
  subject: string
  content: string
  authorName: string
}) {
  return {
    Zeitpunkt: new Date(entry.occurredAt).toISOString(),
    Art: channelLabels[entry.channel],
    Richtung: directionLabels[entry.direction],
    Betreff: entry.subject,
    Inhalt: entry.content,
    "Erfasst von": entry.authorName,
  }
}

/**
 * Answer to a request for information (Art. 15 and 20 GDPR). Opponents and
 * conflict checks stay out: they hold other people's data (Art. 15 (4)).
 */
export async function exportClient(
  db: Database,
  staff: Staff,
  clientId: string
): Promise<DataExport> {
  if (!staff.canManage) throw new ClientError("FORBIDDEN")
  const detail = await getClient(db, staff, clientId)
  const { tasks } = await listTasks(db, staff, { clientId }, Number.MAX_SAFE_INTEGER)
  await logAction(
    db,
    staff,
    { id: detail.id, number: detail.number, organizationId: staff.organizationId },
    "exported"
  )
  return {
    fileName: `datenauskunft-mandant-${detail.number}.json`,
    data: {
      "Stand vom": getToday(),
      Mandantennummer: detail.number,
      Status: clientStatusLabels[detail.status],
      "Angelegt am": new Date(detail.createdAt).toISOString(),
      "Mandat beendet am": detail.endedOn,
      "Aufbewahrung bis": detail.retainedUntil,
      Stammdaten: { ...describeClientData(detail.data), Notizen: detail.data.notes },
      Kontakte: detail.contacts.map((contact) => ({
        Name: contact.name,
        Rolle: contactRoleLabels[contact.role],
        "E-Mail": contact.email,
        Telefon: contact.phone,
        Notizen: contact.notes,
      })),
      Kommunikation: detail.communications.map(describeCommunication),
      "Fristen und Aufgaben": tasks.map((task) => ({
        Art: taskKindLabels[task.kind],
        Bezeichnung: task.title,
        "Fällig am": task.dueOn,
        Status: taskStatusLabels[task.status],
        Notizen: task.notes,
      })),
      Akten: await describeCases(db, clientId),
      Abrechnung: await describeBilling(db, clientId),
      Dokumente: await describeDocuments(db, clientId),
      Mandatsaufnahmen: await describeIntakes(db, clientId, { hideOpponents: true }),
      Änderungen: await describeVersions(db, clientId),
      Portalzugänge: detail.portalAccess.map(({ email, acceptedAt }) => ({
        "E-Mail": email,
        "Aktiviert am": acceptedAt ? new Date(acceptedAt).toISOString() : null,
      })),
    },
  }
}
