import { and, asc, count, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm"
import { findTerms, logBilling, openCase, openClient } from "@/features/billing/lib/billing-access"
import { BillingError } from "@/features/billing/lib/billing-error"
import { findRate, type TimeOwner } from "@/features/billing/lib/rate-service"
import {
  activityLabels,
  TIME_LIST_LIMIT,
  type CreateTimeValues,
  type TimeInput,
  type TimeQuery,
  type UpdateTimeValues,
} from "@/features/billing/types/billing"
import { logAction, type Staff, type Transaction } from "@/features/clients/lib/client-access"
import { getToday } from "@/features/clients/lib/retention"
import type { Database } from "@/lib/db"
import { billingTerms, caseTimer, client, legalCase, timeEntry } from "@/lib/db/schema"
import { formatDuration } from "@/lib/format-duration"

type Entry = typeof timeEntry.$inferSelect

const canEdit = (staff: Staff, entry: Entry) =>
  !entry.invoiceId && (staff.canManage || entry.userId === staff.userId)

/** The client of a time, with or without a case. */
const ownerId = sql`coalesce(${legalCase.clientId}, ${timeEntry.clientId})`

export async function listTimes(
  db: Database,
  staff: Staff,
  { caseId, clientId, person, state }: TimeQuery
) {
  const where = and(
    eq(client.organizationId, staff.organizationId),
    caseId ? eq(timeEntry.caseId, caseId) : undefined,
    clientId ? eq(client.id, clientId) : undefined,
    person ? eq(timeEntry.userId, person) : undefined,
    state === "unbilled"
      ? and(
          isNull(timeEntry.invoiceId),
          eq(timeEntry.billable, true),
          // Other cases are billed by fee; their times are only a record.
          // Without a case that is still open, so these must not be missed.
          or(isNull(timeEntry.caseId), eq(billingTerms.model, "hourly"))
        )
      : state === "billed"
        ? isNotNull(timeEntry.invoiceId)
        : state === "unassigned"
          ? isNull(timeEntry.caseId)
          : undefined
  )
  const [rows, [sums]] = await Promise.all([
    db
      .select({
        entry: timeEntry,
        clientId: client.id,
        clientName: client.name,
        reference: legalCase.reference,
        title: legalCase.title,
      })
      .from(timeEntry)
      .leftJoin(legalCase, eq(legalCase.id, timeEntry.caseId))
      .innerJoin(client, eq(client.id, ownerId))
      .leftJoin(billingTerms, eq(billingTerms.caseId, timeEntry.caseId))
      .where(where)
      .orderBy(desc(timeEntry.performedOn), desc(timeEntry.createdAt))
      .limit(TIME_LIST_LIMIT),
    db
      .select({
        total: count(),
        minutes: sql<number>`coalesce(sum(${timeEntry.minutes}), 0)::int`,
        billableMinutes: sql<number>`coalesce(sum(${timeEntry.minutes}) filter (where ${timeEntry.billable}), 0)::int`,
      })
      .from(timeEntry)
      .leftJoin(legalCase, eq(legalCase.id, timeEntry.caseId))
      .innerJoin(client, eq(client.id, ownerId))
      .leftJoin(billingTerms, eq(billingTerms.caseId, timeEntry.caseId))
      .where(where),
  ])
  return {
    ...sums,
    entries: rows.map(({ entry, reference, title, ...owner }) => ({
      id: entry.id,
      ...owner,
      caseId: entry.caseId,
      caseReference: reference,
      caseTitle: title,
      performedOn: entry.performedOn,
      activity: entry.activity,
      description: entry.description,
      minutes: entry.minutes,
      billable: entry.billable,
      hourlyRate: entry.hourlyRate,
      userName: entry.userName,
      invoiceId: entry.invoiceId,
      canEdit: canEdit(staff, entry),
    })),
  }
}

const describeEntry = ({ activity, minutes }: Pick<Entry, "activity" | "minutes">) =>
  `${activityLabels[activity]}, ${formatDuration(minutes)}`

/** `userId` is who did the work, which isn't always who enters it. */
async function toColumns(
  tx: Transaction,
  staff: Staff,
  { userId, ...owner }: TimeOwner & Pick<Entry, "userId">,
  { hourlyRate, ...input }: TimeInput
) {
  if (input.performedOn > getToday()) throw new BillingError("INVALID_DATE")
  const rate = hourlyRate ?? (await findRate(tx, staff, owner, userId))
  if (rate === null && input.billable && owner.caseId) {
    // It would end up on the invoice for nothing.
    const { model } = await findTerms(tx, owner.caseId)
    if (model === "hourly") throw new BillingError("RATE_MISSING")
  }
  return { ...input, hourlyRate: rate ?? 0 }
}

/** Locks what a time belongs to. */
async function openOwner(tx: Transaction, staff: Staff, { caseId, clientId }: TimeOwner) {
  if (caseId) return openCase(tx, staff, caseId)
  if (!clientId) throw new BillingError("NOT_FOUND")
  return { owner: await openClient(tx, staff, clientId), current: null }
}

/** Without a case there is no history, only the client's log, which holds no details. */
async function logTime(
  tx: Transaction,
  staff: Staff,
  { owner, current }: Awaited<ReturnType<typeof openOwner>>,
  action: "time-added" | "time-changed" | "time-removed",
  detail: string
) {
  await (current
    ? logBilling(tx, staff, { owner, current }, action, detail)
    : logAction(tx, staff, owner, "billing-changed"))
}

export function createTime(
  db: Database,
  staff: Staff,
  { caseId, clientId, fromTimer, ...input }: CreateTimeValues
) {
  return db.transaction(async (tx) => {
    const belongsTo = caseId
      ? { caseId, clientId: null }
      : { caseId: null, clientId: clientId ?? null }
    const target = await openOwner(tx, staff, belongsTo)
    if (fromTimer && caseId) {
      const ended = await tx.delete(caseTimer).where(ownTimer(staff, caseId)).returning()
      // Otherwise a second click would save the same time twice.
      if (!ended.length) throw new BillingError("NO_TIMER")
    }
    const [created] = await tx
      .insert(timeEntry)
      .values({
        ...(await toColumns(tx, staff, { ...belongsTo, userId: staff.userId }, input)),
        ...belongsTo,
        userId: staff.userId,
        userName: staff.name,
      })
      .returning({ id: timeEntry.id })
    await logTime(tx, staff, target, "time-added", describeEntry(input))
    return created
  })
}

/** With `caseId`, time without a case is opened for moving it there. */
async function openEntry(tx: Transaction, staff: Staff, entryId: string, caseId?: string) {
  const [found] = await tx
    .select({ caseId: timeEntry.caseId, clientId: timeEntry.clientId })
    .from(timeEntry)
    .where(eq(timeEntry.id, entryId))
  if (!found) throw new BillingError("NOT_FOUND")
  // Checks the Kanzlei, and locks the case before its times, like everywhere else.
  const source = await openOwner(tx, staff, found)
  const isAssigning = caseId !== undefined && caseId !== found.caseId
  if (isAssigning && found.caseId) throw new BillingError("HAS_CASE")
  const target = isAssigning ? await openCase(tx, staff, caseId) : source
  if (target.owner.id !== source.owner.id) throw new BillingError("NOT_FOUND")
  const [entry] = await tx.select().from(timeEntry).where(eq(timeEntry.id, entryId)).for("update")
  if (!entry) throw new BillingError("NOT_FOUND")
  // Someone else has just assigned it.
  if (entry.caseId !== found.caseId) throw new BillingError("TIMES_CHANGED")
  if (entry.invoiceId) throw new BillingError("BILLED")
  if (!canEdit(staff, entry)) throw new BillingError("FORBIDDEN")
  return { target, entry, isAssigning }
}

export function updateTime(
  db: Database,
  staff: Staff,
  entryId: string,
  { caseId, ...input }: UpdateTimeValues
) {
  return db.transaction(async (tx) => {
    const { target, entry, isAssigning } = await openEntry(tx, staff, entryId, caseId)
    const belongsTo = target.current
      ? { caseId: target.current.id, clientId: null }
      : { caseId: null, clientId: target.owner.id }
    await tx
      .update(timeEntry)
      .set({
        ...(await toColumns(tx, staff, { ...belongsTo, userId: entry.userId }, input)),
        ...belongsTo,
      })
      .where(eq(timeEntry.id, entryId))
    // For the case it is a new time.
    if (isAssigning) return logTime(tx, staff, target, "time-added", describeEntry(input))
    const before = describeEntry(entry)
    const after = describeEntry(input)
    await logTime(
      tx,
      staff,
      target,
      "time-changed",
      before === after ? after : `${before} → ${after}`
    )
  })
}

export function deleteTime(db: Database, staff: Staff, entryId: string) {
  return db.transaction(async (tx) => {
    const { target, entry } = await openEntry(tx, staff, entryId)
    await tx.delete(timeEntry).where(eq(timeEntry.id, entryId))
    await logTime(tx, staff, target, "time-removed", describeEntry(entry))
  })
}

// Timers belong to the person who started them.

const ownTimer = (staff: Staff, caseId: string) =>
  and(eq(caseTimer.userId, staff.userId), eq(caseTimer.caseId, caseId))

const secondsSoFar = sql<number>`(${caseTimer.seconds}
  + coalesce(extract(epoch from (now() at time zone 'utc' - ${caseTimer.startedAt})), 0))::int`
/** The columns have no time zone and hold UTC. */
const databaseNow = sql`now() at time zone 'utc'`

export async function listTimers(db: Database, staff: Staff) {
  const rows = await db
    .select({
      caseId: caseTimer.caseId,
      caseReference: legalCase.reference,
      caseTitle: legalCase.title,
      startedAt: caseTimer.startedAt,
      seconds: secondsSoFar,
    })
    .from(caseTimer)
    .innerJoin(legalCase, eq(legalCase.id, caseTimer.caseId))
    .where(
      and(
        eq(caseTimer.userId, staff.userId),
        eq(legalCase.organizationId, staff.organizationId)
      )
    )
    .orderBy(sql`${caseTimer.startedAt} is null`, asc(legalCase.year), asc(legalCase.number))
  return rows.map(({ startedAt, ...timer }) => ({ ...timer, isRunning: startedAt !== null }))
}

const pauseTimers = (tx: Transaction, staff: Staff) =>
  tx
    .update(caseTimer)
    .set({ seconds: secondsSoFar, startedAt: null })
    .where(and(eq(caseTimer.userId, staff.userId), isNotNull(caseTimer.startedAt)))

/** Starts or continues the timer of a case and pauses the one that was running. */
export function startTimer(db: Database, staff: Staff, caseId: string) {
  return db.transaction(async (tx) => {
    const { current } = await openCase(tx, staff, caseId)
    if (current.status === "closed") throw new BillingError("CASE_CLOSED")
    const running = await tx
      .select({ caseId: caseTimer.caseId })
      .from(caseTimer)
      .where(and(eq(caseTimer.userId, staff.userId), isNotNull(caseTimer.startedAt)))
    if (running.some((timer) => timer.caseId === caseId)) return
    await pauseTimers(tx, staff)
    await tx
      .insert(caseTimer)
      .values({ userId: staff.userId, caseId, startedAt: databaseNow })
      .onConflictDoUpdate({
        target: [caseTimer.userId, caseTimer.caseId],
        set: { startedAt: databaseNow },
      })
  })
}

export async function pauseTimer(db: Database, staff: Staff, caseId: string) {
  await db
    .update(caseTimer)
    .set({ seconds: secondsSoFar, startedAt: null })
    .where(and(ownTimer(staff, caseId), isNotNull(caseTimer.startedAt)))
}

export async function discardTimer(db: Database, staff: Staff, caseId: string) {
  await db.delete(caseTimer).where(ownTimer(staff, caseId))
}

/** Puts exactly these times on an invoice and takes all others off it. */
export async function assignTimes(
  tx: Transaction,
  caseId: string,
  invoiceId: string,
  entryIds: string[]
) {
  await tx.update(timeEntry).set({ invoiceId: null }).where(eq(timeEntry.invoiceId, invoiceId))
  const ids = [...new Set(entryIds)]
  if (!ids.length) return
  const assigned = await tx
    .update(timeEntry)
    .set({ invoiceId })
    .where(
      and(
        inArray(timeEntry.id, ids),
        eq(timeEntry.caseId, caseId),
        eq(timeEntry.billable, true),
        isNull(timeEntry.invoiceId)
      )
    )
    .returning({ id: timeEntry.id })
  if (assigned.length !== ids.length) throw new BillingError("TIMES_CHANGED")
}
