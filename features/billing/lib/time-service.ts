import { and, asc, count, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm"
import { findTerms, logBilling, openCase } from "@/features/billing/lib/billing-access"
import { BillingError } from "@/features/billing/lib/billing-error"
import { findRate } from "@/features/billing/lib/rate-service"
import {
  activityLabels,
  TIME_LIST_LIMIT,
  type CreateTimeValues,
  type TimeInput,
  type TimeQuery,
} from "@/features/billing/types/billing"
import type { Staff, Transaction } from "@/features/clients/lib/client-access"
import { getToday } from "@/features/clients/lib/retention"
import type { Database } from "@/lib/db"
import { billingTerms, caseTimer, legalCase, timeEntry } from "@/lib/db/schema"
import { formatDuration } from "@/lib/format-duration"

type Entry = typeof timeEntry.$inferSelect

const canEdit = (staff: Staff, entry: Entry) =>
  !entry.invoiceId && (staff.canManage || entry.userId === staff.userId)

export async function listTimes(
  db: Database,
  staff: Staff,
  { caseId, person, state }: TimeQuery
) {
  const where = and(
    eq(legalCase.organizationId, staff.organizationId),
    caseId ? eq(timeEntry.caseId, caseId) : undefined,
    person ? eq(timeEntry.userId, person) : undefined,
    state === "unbilled"
      ? and(
          isNull(timeEntry.invoiceId),
          eq(timeEntry.billable, true),
          // Other cases are billed by fee; their times are only a record.
          eq(billingTerms.model, "hourly")
        )
      : state === "billed"
        ? isNotNull(timeEntry.invoiceId)
        : undefined
  )
  const [rows, [sums]] = await Promise.all([
    db
      .select({ entry: timeEntry, reference: legalCase.reference, title: legalCase.title })
      .from(timeEntry)
      .innerJoin(legalCase, eq(legalCase.id, timeEntry.caseId))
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
      .innerJoin(legalCase, eq(legalCase.id, timeEntry.caseId))
      .leftJoin(billingTerms, eq(billingTerms.caseId, timeEntry.caseId))
      .where(where),
  ])
  return {
    ...sums,
    entries: rows.map(({ entry, reference, title }) => ({
      id: entry.id,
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
  { caseId, userId }: Pick<Entry, "caseId" | "userId">,
  { hourlyRate, ...input }: TimeInput
) {
  if (input.performedOn > getToday()) throw new BillingError("INVALID_DATE")
  const rate = hourlyRate ?? (await findRate(tx, staff, caseId, userId))
  if (rate === null && input.billable && (await findTerms(tx, caseId)).model === "hourly") {
    // It would end up on the invoice for nothing.
    throw new BillingError("RATE_MISSING")
  }
  return { ...input, hourlyRate: rate ?? 0 }
}

export function createTime(
  db: Database,
  staff: Staff,
  { caseId, fromTimer, ...input }: CreateTimeValues
) {
  return db.transaction(async (tx) => {
    const target = await openCase(tx, staff, caseId)
    if (fromTimer) {
      const ended = await tx.delete(caseTimer).where(ownTimer(staff, caseId)).returning()
      // Otherwise a second click would save the same time twice.
      if (!ended.length) throw new BillingError("NO_TIMER")
    }
    const [created] = await tx
      .insert(timeEntry)
      .values({
        ...(await toColumns(tx, staff, { caseId, userId: staff.userId }, input)),
        caseId,
        userId: staff.userId,
        userName: staff.name,
      })
      .returning({ id: timeEntry.id })
    await logBilling(tx, staff, target, "time-added", describeEntry(input))
    return created
  })
}

async function openEntry(tx: Transaction, staff: Staff, entryId: string) {
  const [found] = await tx
    .select({ caseId: timeEntry.caseId })
    .from(timeEntry)
    .innerJoin(legalCase, eq(legalCase.id, timeEntry.caseId))
    .where(and(eq(timeEntry.id, entryId), eq(legalCase.organizationId, staff.organizationId)))
  if (!found) throw new BillingError("NOT_FOUND")
  const target = await openCase(tx, staff, found.caseId)
  const [entry] = await tx.select().from(timeEntry).where(eq(timeEntry.id, entryId)).for("update")
  if (!entry) throw new BillingError("NOT_FOUND")
  if (entry.invoiceId) throw new BillingError("BILLED")
  if (!canEdit(staff, entry)) throw new BillingError("FORBIDDEN")
  return { target, entry }
}

export function updateTime(db: Database, staff: Staff, entryId: string, input: TimeInput) {
  return db.transaction(async (tx) => {
    const { target, entry } = await openEntry(tx, staff, entryId)
    await tx
      .update(timeEntry)
      .set(await toColumns(tx, staff, entry, input))
      .where(eq(timeEntry.id, entryId))
    const before = describeEntry(entry)
    const after = describeEntry(input)
    await logBilling(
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
    await logBilling(tx, staff, target, "time-removed", describeEntry(entry))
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
