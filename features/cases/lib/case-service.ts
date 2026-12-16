import { and, asc, count, desc, eq, exists, ilike, inArray, ne, notExists, or, sql, type SQL } from "drizzle-orm"
import { lockCase, logCase } from "@/features/cases/lib/case-access"
import { CaseError } from "@/features/cases/lib/case-error"
import {
  CASE_LIST_LIMIT,
  caseStatusLabels,
  legalAreaLabels,
  partyRoleLabels,
  type CaseDetail,
  type CaseInput,
  type CaseItem,
  type CasePortalValues,
  type CaseQuery,
  type CaseStatusValues,
  type CreateCaseValues,
  type NoteInput,
  type PartyInput,
} from "@/features/cases/types/case"
import {
  lockClient,
  logAction,
  logView,
  type Staff,
  type Transaction,
} from "@/features/clients/lib/client-access"
import { ClientError } from "@/features/clients/lib/client-error"
import { recordConflictCheck } from "@/features/clients/lib/conflict-service"
import { getToday } from "@/features/clients/lib/retention"
import { takeSnapshot } from "@/features/versions/lib/snapshot"
import { saveVersion } from "@/features/versions/lib/version-service"
import { runWorkflows } from "@/features/workflows/lib/run-workflows"
import type { Database } from "@/lib/db"
import {
  caseCounter,
  caseLog,
  caseNote,
  caseParty,
  client,
  legalCase,
  member,
  task,
  user,
} from "@/lib/db/schema"

async function selectItems(
  db: Database,
  where: SQL | undefined,
  order: SQL[],
  limit: number
): Promise<CaseItem[]> {
  const rows = await db
    .select({ row: legalCase, clientName: client.name, responsible: user.name })
    .from(legalCase)
    .innerJoin(client, eq(client.id, legalCase.clientId))
    .leftJoin(user, eq(user.id, legalCase.responsibleUserId))
    .where(where)
    .orderBy(...order)
    .limit(limit)
  const ids = rows.map(({ row }) => row.id)
  if (!ids.length) return []
  const [opponents, tasks] = await Promise.all([
    db
      .select({ caseId: caseParty.caseId, name: caseParty.name })
      .from(caseParty)
      .where(and(inArray(caseParty.caseId, ids), eq(caseParty.role, "opponent")))
      .orderBy(asc(caseParty.createdAt)),
    db
      .selectDistinctOn([task.caseId], {
        caseId: task.caseId,
        id: task.id,
        kind: task.kind,
        title: task.title,
        dueOn: task.dueOn,
      })
      .from(task)
      .where(and(inArray(task.caseId, ids), eq(task.status, "open")))
      .orderBy(asc(task.caseId), asc(task.dueOn), asc(task.dueTime)),
  ])
  return rows.map(({ row, clientName, responsible }) => {
    const next = tasks.find(({ caseId }) => caseId === row.id)
    return {
      id: row.id,
      reference: row.reference,
      title: row.title,
      area: row.area,
      status: row.status,
      clientId: row.clientId,
      clientName,
      responsible,
      opponents: opponents.filter(({ caseId }) => caseId === row.id).map(({ name }) => name),
      nextTask: next
        ? { id: next.id, kind: next.kind, title: next.title, dueOn: next.dueOn }
        : null,
      updatedAt: row.updatedAt.getTime(),
    }
  })
}

export async function listCases(
  db: Database,
  staff: Staff,
  { search, filter, area, responsible, clientId }: CaseQuery
) {
  const pattern = `%${(search ?? "").replace(/[\\%_]/g, "\\$&")}%`
  const where = and(
    eq(legalCase.organizationId, staff.organizationId),
    clientId ? eq(legalCase.clientId, clientId) : undefined,
    area ? eq(legalCase.area, area) : undefined,
    responsible ? eq(legalCase.responsibleUserId, responsible) : undefined,
    filter === "without-task"
      ? and(
          ne(legalCase.status, "closed"),
          notExists(
            db
              .select({ id: task.id })
              .from(task)
              .where(and(eq(task.caseId, legalCase.id), eq(task.status, "open")))
          )
        )
      : filter
        ? eq(legalCase.status, filter)
        : undefined,
    search
      ? or(
          ilike(legalCase.reference, pattern),
          ilike(legalCase.title, pattern),
          ilike(client.name, pattern),
          exists(
            db
              .select({ id: caseParty.id })
              .from(caseParty)
              .where(
                and(
                  eq(caseParty.caseId, legalCase.id),
                  or(ilike(caseParty.name, pattern), ilike(caseParty.reference, pattern))
                )
              )
          )
        )
      : undefined
  )
  const [cases, [{ total }]] = await Promise.all([
    selectItems(db, where, [desc(legalCase.year), desc(legalCase.number)], CASE_LIST_LIMIT),
    db
      .select({ total: count() })
      .from(legalCase)
      .innerJoin(client, eq(client.id, legalCase.clientId))
      .where(where),
  ])
  return { cases, total }
}

/** For the dashboard. */
export async function getCaseSummary(db: Database, staff: Staff) {
  const inKanzlei = eq(legalCase.organizationId, staff.organizationId)
  const [recent, [{ openCases }]] = await Promise.all([
    selectItems(db, inKanzlei, [desc(legalCase.updatedAt)], 5),
    db
      .select({ openCases: count() })
      .from(legalCase)
      .where(and(inKanzlei, eq(legalCase.status, "open"))),
  ])
  return { openCases, recent }
}

export async function getCase(db: Database, staff: Staff, caseId: string): Promise<CaseDetail> {
  const [found] = await db
    .select({ row: legalCase, client, responsible: user.name })
    .from(legalCase)
    .innerJoin(client, eq(client.id, legalCase.clientId))
    .leftJoin(user, eq(user.id, legalCase.responsibleUserId))
    .where(and(eq(legalCase.id, caseId), eq(legalCase.organizationId, staff.organizationId)))
  if (!found) throw new CaseError("NOT_FOUND")
  const { row } = found
  const [parties, notes, log] = await Promise.all([
    db
      .select()
      .from(caseParty)
      .where(eq(caseParty.caseId, caseId))
      .orderBy(asc(caseParty.createdAt)),
    db
      .select()
      .from(caseNote)
      .where(eq(caseNote.caseId, caseId))
      .orderBy(desc(caseNote.createdAt)),
    db.select().from(caseLog).where(eq(caseLog.caseId, caseId)).orderBy(desc(caseLog.createdAt)),
  ])
  await logView(db, staff, found.client)
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    closedOn: row.closedOn,
    clientId: row.clientId,
    clientName: found.client.name,
    conflictStatus: found.client.conflictStatus,
    responsible: found.responsible,
    portal: {
      visible: row.visibleToClient,
      note: row.clientNote,
      noteAt: row.clientNoteAt?.getTime() ?? null,
    },
    data: {
      title: row.title,
      area: row.area,
      description: row.description,
      responsibleUserId: row.responsibleUserId ?? "",
      openedOn: row.openedOn,
    },
    parties: parties.map(({ id, role, name, reference, email, phone, address, notes }) => ({
      id,
      role,
      name,
      reference,
      email,
      phone,
      address,
      notes,
    })),
    notes: notes.map(({ id, content, authorName, authorUserId, createdAt }) => ({
      id,
      content,
      authorName,
      createdAt: createdAt.getTime(),
      canDelete: staff.canManage || authorUserId === staff.userId,
    })),
    log: log.map(({ id, action, userName, detail, createdAt }) => ({
      id,
      action,
      userName,
      detail,
      createdAt: createdAt.getTime(),
    })),
  }
}

async function checkColleague(tx: Transaction, staff: Staff, userId: string) {
  if (!userId) return
  const [colleague] = await tx
    .select({ id: member.id })
    .from(member)
    .where(and(eq(member.userId, userId), eq(member.organizationId, staff.organizationId)))
  if (!colleague) throw new CaseError("INVALID_REFERENCE")
}

/** The client of a case; always locked before the case itself. */
async function lockClientOf(tx: Transaction, staff: Staff, clientId: string) {
  try {
    return await lockClient(tx, staff, clientId)
  } catch (error) {
    if (error instanceof ClientError) throw new CaseError("INVALID_REFERENCE")
    throw error
  }
}

/** Locks a case with its client, for a change that is logged with both. */
async function openForChange(tx: Transaction, staff: Staff, caseId: string) {
  const [found] = await tx
    .select({ clientId: legalCase.clientId })
    .from(legalCase)
    .where(and(eq(legalCase.id, caseId), eq(legalCase.organizationId, staff.organizationId)))
  if (!found) throw new CaseError("NOT_FOUND")
  const owner = await lockClientOf(tx, staff, found.clientId)
  const current = await lockCase(tx, staff, caseId)
  if (!current) throw new CaseError("NOT_FOUND")
  return { owner, current }
}

/** The result may also change the client, whose versions show it. */
async function checkConflicts(tx: Transaction, staff: Staff, owner: typeof client.$inferSelect) {
  const before = await takeSnapshot(tx, "client", owner.id)
  await recordConflictCheck(tx, staff, owner)
  await saveVersion(tx, staff, "client", owner.id, before)
}

const getOpponentNames = (parties: Array<{ name: string }>) =>
  parties.map(({ name }) => name).join(", ")

export function createCase(
  db: Pick<Database, "transaction">,
  staff: Staff,
  { clientId, opponents, ...input }: CreateCaseValues
) {
  const today = getToday()
  if (input.openedOn > today) throw new CaseError("INVALID_DATE")
  return db.transaction(async (tx) => {
    const owner = await lockClientOf(tx, staff, clientId)
    if (owner.status === "ended") throw new CaseError("CLIENT_ENDED")
    await checkColleague(tx, staff, input.responsibleUserId)
    const year = Number(today.slice(0, 4))
    const [{ last: number }] = await tx
      .insert(caseCounter)
      .values({ organizationId: staff.organizationId, year, last: 1 })
      .onConflictDoUpdate({
        target: [caseCounter.organizationId, caseCounter.year],
        set: { last: sql`${caseCounter.last} + 1` },
      })
      .returning({ last: caseCounter.last })
    const reference = `${number}/${today.slice(2, 4)}`
    const [created] = await tx
      .insert(legalCase)
      .values({
        ...input,
        responsibleUserId: input.responsibleUserId || null,
        organizationId: staff.organizationId,
        clientId,
        year,
        number,
        reference,
      })
      .returning({ id: legalCase.id })
    await logCase(tx, created.id, staff.name, "created", `Aktenzeichen ${reference}`)
    await logAction(tx, staff, owner, "case-added")
    if (opponents.length) {
      const parties = opponents.map((name) => ({
        caseId: created.id,
        role: "opponent" as const,
        name,
      }))
      await tx.insert(caseParty).values(parties)
      await logCase(
        tx,
        created.id,
        staff.name,
        "party-added",
        `${partyRoleLabels.opponent}: ${getOpponentNames(parties)}`
      )
      await checkConflicts(tx, staff, owner)
    }
    await saveVersion(tx, staff, "case", created.id, null)
    await runWorkflows(tx, staff, {
      trigger: "case-opened",
      subjectId: created.id,
      clientId,
      caseId: created.id,
      area: input.area,
    })
    return created
  })
}

export function updateCase(db: Database, staff: Staff, caseId: string, input: CaseInput) {
  if (input.openedOn > getToday()) throw new CaseError("INVALID_DATE")
  return db.transaction(async (tx) => {
    const { owner, current } = await openForChange(tx, staff, caseId)
    const before = await takeSnapshot(tx, "case", caseId)
    // A colleague who has left may stay responsible until someone changes it.
    if (input.responsibleUserId !== (current.responsibleUserId ?? "")) {
      await checkColleague(tx, staff, input.responsibleUserId)
    }
    await tx
      .update(legalCase)
      .set({ ...input, responsibleUserId: input.responsibleUserId || null })
      .where(eq(legalCase.id, caseId))
    await logCase(tx, caseId, staff.name, "updated")
    await logAction(tx, staff, owner, "case-changed")
    await saveVersion(tx, staff, "case", caseId, before)
  })
}

/** Shows the client the case with a note, or hides it. Returns the client's id. */
export function changeCasePortal(
  db: Database,
  staff: Staff,
  caseId: string,
  { visible, note }: CasePortalValues
) {
  return db.transaction(async (tx) => {
    const { owner, current } = await openForChange(tx, staff, caseId)
    const before = await takeSnapshot(tx, "case", caseId)
    await tx
      .update(legalCase)
      .set({
        visibleToClient: visible,
        clientNote: note,
        // The client sees how old the note is, so it only moves with its text.
        ...(note === current.clientNote ? {} : { clientNoteAt: note ? new Date() : null }),
      })
      .where(eq(legalCase.id, caseId))
    await logCase(
      tx,
      caseId,
      staff.name,
      "portal-changed",
      visible ? "Im Portal sichtbar" : "Im Portal nicht sichtbar"
    )
    await logAction(tx, staff, owner, "case-changed")
    await saveVersion(tx, staff, "case", caseId, before)
    return owner.id
  })
}

/** Nothing open may get lost in a closed case. */
export function changeCaseStatus(
  db: Database,
  staff: Staff,
  caseId: string,
  { status, note }: CaseStatusValues
) {
  return db.transaction(async (tx) => {
    const { owner, current } = await openForChange(tx, staff, caseId)
    const before = await takeSnapshot(tx, "case", caseId)
    if (current.status === status) throw new CaseError("INVALID_STATUS")
    if (status === "closed") {
      const [open] = await tx
        .select({ id: task.id })
        .from(task)
        .where(and(eq(task.caseId, caseId), eq(task.status, "open")))
        .limit(1)
      if (open) throw new CaseError("OPEN_TASKS")
    } else if (owner.status === "ended") {
      throw new CaseError("CLIENT_ENDED")
    }
    await tx
      .update(legalCase)
      .set({ status, closedOn: status === "closed" ? getToday() : null })
      .where(eq(legalCase.id, caseId))
    const change = `${caseStatusLabels[current.status]} → ${caseStatusLabels[status]}`
    await logCase(
      tx,
      caseId,
      staff.name,
      "status-changed",
      note ? `${change}. ${note}` : change
    )
    await logAction(tx, staff, owner, "case-changed")
    await saveVersion(tx, staff, "case", caseId, before)
    if (status === "closed") {
      await runWorkflows(tx, staff, {
        trigger: "case-closed",
        subjectId: caseId,
        clientId: current.clientId,
        caseId,
        area: current.area,
      })
    }
  })
}

/** Adds someone, or changes the one with the given id. */
export function saveParty(
  db: Database,
  staff: Staff,
  caseId: string,
  input: PartyInput,
  partyId?: string
) {
  return db.transaction(async (tx) => {
    const { owner } = await openForChange(tx, staff, caseId)
    const before = await takeSnapshot(tx, "case", caseId)
    let previous: { role: string; name: string } | undefined
    if (partyId) {
      const scope = and(eq(caseParty.id, partyId), eq(caseParty.caseId, caseId))
      previous = (await tx.select().from(caseParty).where(scope))[0]
      if (!previous) throw new CaseError("NOT_FOUND")
      await tx.update(caseParty).set(input).where(scope)
    } else {
      await tx.insert(caseParty).values({ ...input, caseId })
    }
    await logCase(
      tx,
      caseId,
      staff.name,
      partyId ? "party-changed" : "party-added",
      `${partyRoleLabels[input.role]}: ${input.name}`
    )
    await logAction(tx, staff, owner, "case-changed")
    await saveVersion(tx, staff, "case", caseId, before)
    // A new name on the other side always needs a new conflict check.
    if (
      input.role === "opponent" &&
      (previous?.role !== "opponent" || previous.name !== input.name)
    ) {
      await checkConflicts(tx, staff, owner)
    }
  })
}

export function deleteParty(db: Database, staff: Staff, caseId: string, partyId: string) {
  return db.transaction(async (tx) => {
    const { owner } = await openForChange(tx, staff, caseId)
    const before = await takeSnapshot(tx, "case", caseId)
    const [deleted] = await tx
      .delete(caseParty)
      .where(and(eq(caseParty.id, partyId), eq(caseParty.caseId, caseId)))
      .returning()
    if (!deleted) throw new CaseError("NOT_FOUND")
    await logCase(
      tx,
      caseId,
      staff.name,
      "party-removed",
      `${partyRoleLabels[deleted.role]}: ${deleted.name}`
    )
    await logAction(tx, staff, owner, "case-changed")
    await saveVersion(tx, staff, "case", caseId, before)
  })
}

export function addNote(db: Database, staff: Staff, caseId: string, { content }: NoteInput) {
  return db.transaction(async (tx) => {
    const { owner } = await openForChange(tx, staff, caseId)
    const before = await takeSnapshot(tx, "case", caseId)
    await tx
      .insert(caseNote)
      .values({ caseId, content, authorUserId: staff.userId, authorName: staff.name })
    await logCase(tx, caseId, staff.name, "note-added")
    await logAction(tx, staff, owner, "case-changed")
    await saveVersion(tx, staff, "case", caseId, before)
  })
}

export function deleteNote(db: Database, staff: Staff, caseId: string, noteId: string) {
  return db.transaction(async (tx) => {
    const { owner } = await openForChange(tx, staff, caseId)
    const before = await takeSnapshot(tx, "case", caseId)
    const scope = and(eq(caseNote.id, noteId), eq(caseNote.caseId, caseId))
    const [note] = await tx.select().from(caseNote).where(scope)
    if (!note) throw new CaseError("NOT_FOUND")
    if (!staff.canManage && note.authorUserId !== staff.userId) throw new CaseError("FORBIDDEN")
    await tx.delete(caseNote).where(scope)
    await logCase(tx, caseId, staff.name, "note-deleted")
    await logAction(tx, staff, owner, "case-changed")
    await saveVersion(tx, staff, "case", caseId, before)
  })
}

/** For a request for information. Parties stay out: it's other people's data. */
export async function describeCases(db: Database, clientId: string) {
  const [rows, notes] = await Promise.all([
    db
      .select()
      .from(legalCase)
      .where(eq(legalCase.clientId, clientId))
      .orderBy(asc(legalCase.year), asc(legalCase.number)),
    db
      .select({ note: caseNote })
      .from(caseNote)
      .innerJoin(legalCase, eq(legalCase.id, caseNote.caseId))
      .where(eq(legalCase.clientId, clientId))
      .orderBy(asc(caseNote.createdAt)),
  ])
  return rows.map((row) => ({
    Aktenzeichen: row.reference,
    Bezeichnung: row.title,
    Sachgebiet: legalAreaLabels[row.area],
    Status: caseStatusLabels[row.status],
    Sachverhalt: row.description,
    "Angelegt am": row.openedOn,
    "Abgeschlossen am": row.closedOn,
    "Stand im Mandantenportal": row.visibleToClient ? row.clientNote : null,
    Notizen: notes
      .filter(({ note }) => note.caseId === row.id)
      .map(({ note }) => ({
        Zeitpunkt: note.createdAt.toISOString(),
        Inhalt: note.content,
        "Erfasst von": note.authorName,
      })),
  }))
}
