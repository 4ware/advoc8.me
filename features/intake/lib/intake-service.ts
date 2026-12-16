import { and, desc, eq, ne } from "drizzle-orm"
import { createCase } from "@/features/cases/lib/case-service"
import { legalAreaLabels } from "@/features/cases/types/case"
import {
  lockClient,
  logAction,
  type Staff,
  type Transaction,
} from "@/features/clients/lib/client-access"
import { ClientError } from "@/features/clients/lib/client-error"
import { describeContact } from "@/features/clients/lib/client-export"
import { toClientInput, updateClient } from "@/features/clients/lib/client-service"
import { recordConflictCheck } from "@/features/clients/lib/conflict-service"
import { splitNames } from "@/features/clients/lib/options"
import { getToday } from "@/features/clients/lib/retention"
import {
  intakeStatusLabels,
  type Intake,
  type IntakeContact,
  type IntakeData,
  type PortalIntake,
} from "@/features/intake/types/intake"
import { notifyPortalUsers, notifyStaff } from "@/features/portal/lib/portal-notices"
import { takeSnapshot } from "@/features/versions/lib/snapshot"
import { saveVersion } from "@/features/versions/lib/version-service"
import { runWorkflows } from "@/features/workflows/lib/run-workflows"
import type { Database } from "@/lib/db"
import { client, clientIntake, clientOpponent, clientPortalAccess } from "@/lib/db/schema"

type Context = { db: Database; baseURL: string }
type Client = typeof client.$inferSelect

async function findOpenIntake(db: Database | Transaction, clientId: string) {
  const [row] = await db
    .select()
    .from(clientIntake)
    .where(and(eq(clientIntake.clientId, clientId), ne(clientIntake.status, "accepted")))
    .orderBy(desc(clientIntake.createdAt))
    .limit(1)
  return row ?? null
}

/** The open intake; the client's lock keeps it from changing meanwhile. */
async function requireIntake(
  tx: Transaction,
  clientId: string,
  status: "requested" | "submitted"
) {
  const row = await findOpenIntake(tx, clientId)
  if (row?.status !== status) throw new ClientError("INVALID_STATUS")
  return row
}

const listRows = (db: Database, clientId: string) =>
  db
    .select()
    .from(clientIntake)
    .where(eq(clientIntake.clientId, clientId))
    .orderBy(desc(clientIntake.createdAt))

/** Newest first. */
export async function listIntakes(
  db: Database,
  staff: Staff,
  clientId: string
): Promise<Intake[]> {
  const [target] = await db
    .select({ id: client.id })
    .from(client)
    .where(and(eq(client.id, clientId), eq(client.organizationId, staff.organizationId)))
  if (!target) throw new ClientError("NOT_FOUND")
  const rows = await listRows(db, clientId)
  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    note: row.note,
    data: row.data,
    requestedBy: row.requestedBy,
    createdAt: row.createdAt.getTime(),
    submittedBy: row.submittedBy,
    submittedAt: row.submittedAt?.getTime() ?? null,
    acceptedBy: row.acceptedBy,
    acceptedAt: row.acceptedAt?.getTime() ?? null,
  }))
}

const notifyRequested = (context: Context, staff: Staff, clientId: string, noticeId: string) =>
  notifyPortalUsers(context, staff, clientId, {
    kind: "intake-requested",
    noticeId,
    tab: "intake",
  })

/** Someone only invited so far finds the form on their first visit. */
export async function requestIntake(
  context: Context,
  staff: Staff,
  clientId: string,
  note: string
) {
  const intakeId = await context.db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    if (target.status === "ended" || (await findOpenIntake(tx, clientId))) {
      throw new ClientError("INVALID_STATUS")
    }
    const [access] = await tx
      .select({ id: clientPortalAccess.id })
      .from(clientPortalAccess)
      .where(eq(clientPortalAccess.clientId, clientId))
      .limit(1)
    if (!access) throw new ClientError("NO_PORTAL_ACCESS")
    const [created] = await tx
      .insert(clientIntake)
      .values({ clientId, note, requestedBy: staff.name })
      .returning({ id: clientIntake.id })
    await logAction(tx, staff, target, "intake-requested")
    return created.id
  })
  await notifyRequested(context, staff, clientId, `intake/${intakeId}`)
}

/** The client can change the answers and submit them again. */
export async function returnIntake(
  context: Context,
  staff: Staff,
  clientId: string,
  note: string
) {
  const noticeId = await context.db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const { id, submittedAt } = await requireIntake(tx, clientId, "submitted")
    await tx
      .update(clientIntake)
      .set({ status: "requested", note })
      .where(eq(clientIntake.id, id))
    await logAction(tx, staff, target, "intake-requested")
    return `intake/${id}/${submittedAt?.getTime()}`
  })
  await notifyRequested(context, staff, clientId, noticeId)
}

export function withdrawIntake(db: Database, staff: Staff, clientId: string) {
  return db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const { id } = await requireIntake(tx, clientId, "requested")
    await tx.delete(clientIntake).where(eq(clientIntake.id, id))
    await logAction(tx, staff, target, "intake-withdrawn")
  })
}

/** The fields an intake shares with the client's master data. */
const pickContact = (data: IntakeContact): IntakeContact => ({
  type: data.type,
  salutation: data.salutation,
  firstName: data.firstName,
  lastName: data.lastName,
  companyName: data.companyName,
  birthDate: data.birthDate,
  registerNumber: data.registerNumber,
  taxId: data.taxId,
  email: data.email,
  phone: data.phone,
  street: data.street,
  postalCode: data.postalCode,
  city: data.city,
  country: data.country,
})

const describeMatter = ({ description, deadlines, insurance }: IntakeData) =>
  [
    description,
    deadlines && `Fristen und Termine laut Mandant (ungeprüft): ${deadlines}`,
    insurance && `Rechtsschutzversicherung: ${insurance}`,
  ]
    .filter(Boolean)
    .join("\n\n")

/**
 * Takes the answers over as if a colleague had typed them: master data, opponents with
 * a new conflict check and, if wanted, a case. Deadlines are never entered by themselves.
 */
export function acceptIntake(db: Database, staff: Staff, clientId: string, withCase: boolean) {
  return db.transaction(async (tx) => {
    const target = await lockClient(tx, staff, clientId)
    const intake = await requireIntake(tx, clientId, "submitted")
    if (!intake.data || !intake.submittedAt || target.status === "ended") {
      throw new ClientError("INVALID_STATUS")
    }
    const { area, subject, opponents, emailConsent } = intake.data
    const known = toClientInput(target)
    await updateClient(tx, staff, clientId, {
      ...known,
      ...pickContact(intake.data),
      emailConsentOn:
        known.emailConsentOn || (emailConsent ? getToday(intake.submittedAt) : ""),
    })

    const names = [...new Set(splitNames(opponents))]
    let caseId: string | null = null
    if (withCase) {
      const created = await createCase(tx, staff, {
        clientId,
        title: subject,
        area,
        description: describeMatter(intake.data),
        responsibleUserId: staff.userId,
        openedOn: getToday(),
        opponents: names,
      })
      caseId = created.id
    } else {
      await addOpponents(tx, staff, clientId, names)
    }
    await tx
      .update(clientIntake)
      .set({ status: "accepted", acceptedBy: staff.name, acceptedAt: new Date() })
      .where(eq(clientIntake.id, intake.id))
    await logAction(tx, staff, target, "intake-accepted")
    return { caseId }
  })
}

async function addOpponents(tx: Transaction, staff: Staff, clientId: string, names: string[]) {
  const existing = await tx
    .select({ name: clientOpponent.name })
    .from(clientOpponent)
    .where(eq(clientOpponent.clientId, clientId))
  const added = names.filter((name) => !existing.some((entry) => entry.name === name))
  if (!added.length) return
  // Read again: its name may just have changed.
  const target = await lockClient(tx, staff, clientId)
  const before = await takeSnapshot(tx, "client", clientId)
  await tx.insert(clientOpponent).values(added.map((name) => ({ clientId, name })))
  await logAction(tx, staff, target, "opponents-changed")
  await recordConflictCheck(tx, staff, target)
  await saveVersion(tx, staff, "client", clientId, before)
}

// The client's side; the portal checks who may see this client.

function getKnownData(target: Client): IntakeData {
  const known = toClientInput(target)
  return {
    // Internal notes must not get into what the client sees.
    ...pickContact(known),
    area: "other",
    subject: "",
    description: "",
    opponents: "",
    deadlines: "",
    insurance: "",
    emailConsent: Boolean(known.emailConsentOn),
  }
}

export async function getPortalIntake(
  db: Database,
  target: Client
): Promise<PortalIntake | null> {
  const row = await findOpenIntake(db, target.id)
  if (!row || row.status === "accepted") return null
  return {
    status: row.status,
    note: row.note,
    data: row.data ?? getKnownData(target),
    submittedAt: row.submittedAt?.getTime() ?? null,
  }
}

/** `actor` is the portal user, acting within the Kanzlei of this client. */
export async function submitIntake(
  context: Context,
  actor: Staff,
  clientId: string,
  data: IntakeData
) {
  const submittedAt = new Date()
  const { target, intakeId } = await context.db.transaction(async (tx) => {
    const target = await lockClient(tx, actor, clientId)
    const { id } = await requireIntake(tx, clientId, "requested")
    await tx
      .update(clientIntake)
      .set({ status: "submitted", data, submittedBy: actor.name, submittedAt })
      .where(eq(clientIntake.id, id))
    await logAction(tx, actor, target, "intake-submitted")
    await runWorkflows(tx, actor, {
      trigger: "intake-submitted",
      subjectId: id,
      clientId,
      caseId: null,
    })
    return { target, intakeId: id }
  })
  await notifyStaff(context, target, {
    kind: "intake-submitted",
    noticeId: `intake/${intakeId}/${submittedAt.getTime()}`,
    tab: "portal",
  })
}

/**
 * For requests for information. `hideOpponents`: in the Kanzlei's own export, other
 * people's names stay out; the client's own copy shows what they wrote.
 */
export async function describeIntakes(
  db: Database,
  clientId: string,
  { hideOpponents = false } = {}
) {
  const rows = await listRows(db, clientId)
  return rows.map(({ data, ...row }) => ({
    "Angefordert am": row.createdAt.toISOString(),
    Status: intakeStatusLabels[row.status],
    "Ausgefüllt am": row.submittedAt?.toISOString() ?? null,
    "Ausgefüllt von": row.submittedBy,
    Angaben: data && {
      ...describeContact(data),
      Sachgebiet: legalAreaLabels[data.area],
      Anliegen: data.subject,
      Schilderung: data.description,
      ...(hideOpponents ? {} : { Gegenseite: splitNames(data.opponents) }),
      "Fristen und Termine": data.deadlines,
      Rechtsschutzversicherung: data.insurance,
      "Einwilligung E-Mail-Kommunikation": data.emailConsent,
    },
  }))
}
