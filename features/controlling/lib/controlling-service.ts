import { and, asc, between, count, desc, eq, isNull, ne, or, sql } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import { isPayable, open, received } from "@/features/billing/lib/invoice-service"
import { legalAreaLabels } from "@/features/cases/types/case"
import type { Staff } from "@/features/clients/lib/client-access"
import { getToday } from "@/features/clients/lib/retention"
import { ControllingError } from "@/features/controlling/lib/controlling-error"
import { getAgeGroup, sum } from "@/features/controlling/lib/figures"
import {
  countWorkdays,
  getBuckets,
  getYearBefore,
  untilToday,
} from "@/features/controlling/lib/period"
import {
  ageGroups,
  type CapacityInput,
  type CaseFigures,
  type Person,
  type Range,
  type Receivables,
  type Revenue,
  type Share,
  type Statistics,
} from "@/features/controlling/types/controlling"
import type { Database } from "@/lib/db"
import {
  billingTerms,
  client,
  invoice,
  invoicePayment,
  legalCase,
  member,
  staffCapacity,
  timeEntry,
  user,
} from "@/lib/db/schema"

// Every query starts from the Kanzlei of the staff member.

/** The client of a time, which may have no case yet. */
const timeOwnerId = sql`coalesce(${legalCase.clientId}, ${timeEntry.clientId})`
const cancelled = alias(invoice, "cancelled_invoice")
/** Net fees of an issued invoice; court fees passed on are no revenue. */
const fees = sql<number>`(${invoice.snapshot}->'calculation'->>'taxableNet')::float8`

/**
 * Interim and final invoices with the day they count. Final invoices hold the
 * whole fee, so advances are left out; otherwise they would count twice. A
 * cancelled invoice still counts on its day and its cancellation takes it back.
 */
const selectFees = (db: Database, staff: Staff) =>
  db
    .select({
      issuedOn: sql<string>`${invoice.issuedOn}::text`.as("issued_on"),
      caseId: invoice.caseId,
      fees: fees.as("fees"),
    })
    .from(invoice)
    .leftJoin(cancelled, eq(cancelled.id, invoice.cancelsId))
    .where(
      and(
        eq(invoice.organizationId, staff.organizationId),
        ne(invoice.status, "draft"),
        sql`coalesce(${cancelled.kind}, ${invoice.kind}) in ('interim', 'final')`
      )
    )
    .as("fee")

/** Net fees of advances waiting for their final invoice, by case. */
const selectAdvances = (db: Database, staff: Staff) =>
  db
    .select({ caseId: invoice.caseId, advances: sql<number>`sum(${fees})`.as("advances") })
    .from(invoice)
    .where(
      and(eq(invoice.organizationId, staff.organizationId), eq(invoice.kind, "advance"), isPayable)
    )
    .groupBy(invoice.caseId)

function toShares(rows: Array<{ key: string; label: string; fees: number }>): Share[] {
  const shares = new Map<string, Share>()
  for (const { key, label, fees } of rows) {
    const share = shares.get(key) ?? { key, label, fees: 0 }
    share.fees += fees
    shares.set(key, share)
  }
  return [...shares.values()].filter((share) => share.fees).sort((a, b) => b.fees - a.fees)
}

export async function getRevenue(db: Database, staff: Staff, range: Range): Promise<Revenue> {
  const current = untilToday(range, getToday())
  const before = getYearBefore(current)
  const fee = selectFees(db, staff)
  const findFees = ({ from, to }: Range) =>
    db
      .select({
        day: fee.issuedOn,
        fees: fee.fees,
        clientId: client.id,
        clientName: client.name,
        area: legalCase.area,
        responsibleId: user.id,
        responsibleName: user.name,
      })
      .from(fee)
      .innerJoin(legalCase, eq(legalCase.id, fee.caseId))
      .innerJoin(client, eq(client.id, legalCase.clientId))
      .leftJoin(user, eq(user.id, legalCase.responsibleUserId))
      .where(between(fee.issuedOn, from, to))
  const [rows, previous, payments, advances] = await Promise.all([
    findFees(current),
    before ? findFees(before) : null,
    db
      .select({
        day: invoicePayment.paidOn,
        amount: sql<number>`sum(${invoicePayment.amount})::float8`,
      })
      .from(invoicePayment)
      .innerJoin(invoice, eq(invoice.id, invoicePayment.invoiceId))
      .where(
        and(
          eq(invoice.organizationId, staff.organizationId),
          isNull(invoicePayment.reversedAt),
          between(invoicePayment.paidOn, current.from, current.to)
        )
      )
      .groupBy(invoicePayment.paidOn),
    selectAdvances(db, staff),
  ])

  // "All" begins with the first entry instead of years without any.
  const first = [...rows, ...payments].map(({ day }) => day).sort()[0] ?? current.to
  const { unit, keys } = getBuckets({
    from: getYearBefore(current) ? current.from : first,
    to: current.to,
  })
  const isIn = (key: string) => (row: { day: string }) => row.day.startsWith(key)
  return {
    fees: sum(rows, (row) => row.fees),
    previousFees: previous && sum(previous, (row) => row.fees),
    received: sum(payments, (row) => row.amount),
    advances: sum(advances, (row) => row.advances),
    unit,
    buckets: keys.map((key) => ({
      key,
      fees: sum(rows.filter(isIn(key)), (row) => row.fees),
      received: sum(payments.filter(isIn(key)), (row) => row.amount),
    })),
    byClient: toShares(
      rows.map((row) => ({ key: row.clientId, label: row.clientName, fees: row.fees }))
    ),
    byArea: toShares(
      rows.map((row) => ({ key: row.area, label: legalAreaLabels[row.area], fees: row.fees }))
    ),
    byResponsible: toShares(
      rows.map((row) => ({
        key: row.responsibleId ?? "",
        label: row.responsibleName ?? "Niemand zugeordnet",
        fees: row.fees,
      }))
    ),
  }
}

export async function getUtilization(
  db: Database,
  staff: Staff,
  range: Range
): Promise<{ people: Person[] }> {
  const { from, to } = untilToday(range, getToday())
  const inRange = between(timeEntry.performedOn, from, to)
  const [members, times] = await Promise.all([
    db
      .select({
        userId: member.userId,
        name: user.name,
        position: member.position,
        joinedAt: member.createdAt,
        weeklyMinutes: staffCapacity.weeklyMinutes,
        hourlyCost: staffCapacity.hourlyCost,
      })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .leftJoin(
        staffCapacity,
        and(
          eq(staffCapacity.userId, member.userId),
          eq(staffCapacity.organizationId, member.organizationId)
        )
      )
      .where(eq(member.organizationId, staff.organizationId))
      .orderBy(asc(user.name)),
    db
      .select({
        userId: timeEntry.userId,
        // One row per person; without the account, the name is all there is.
        name: sql<string>`max(${timeEntry.userName})`,
        firstDay: sql<string>`min(${timeEntry.performedOn})::text`,
        minutes: sql<number>`coalesce(sum(${timeEntry.minutes}) filter (where ${inRange}), 0)::int`,
        billableMinutes: sql<number>`coalesce(sum(${timeEntry.minutes}) filter (where ${inRange} and ${timeEntry.billable}), 0)::int`,
      })
      .from(timeEntry)
      .leftJoin(legalCase, eq(legalCase.id, timeEntry.caseId))
      .innerJoin(client, eq(client.id, timeOwnerId))
      .where(eq(client.organizationId, staff.organizationId))
      .groupBy(
        timeEntry.userId,
        sql`case when ${timeEntry.userId} is null then ${timeEntry.userName} end`
      ),
  ])

  const people = members.map(({ joinedAt, ...person }): Person => {
    const time = times.find(({ userId }) => userId === person.userId)
    // Nobody can be busy before they were there; times may reach back further than the account.
    const start = [getToday(joinedAt), time?.firstDay ?? to].sort()[0]
    return {
      ...person,
      minutes: time?.minutes ?? 0,
      billableMinutes: time?.billableMinutes ?? 0,
      targetMinutes:
        person.weeklyMinutes === null
          ? null
          : Math.round(
              (person.weeklyMinutes / 5) * countWorkdays({ from: start > from ? start : from, to })
            ),
    }
  })
  const former = times
    .filter(({ userId, minutes }) => minutes && !members.some((row) => row.userId === userId))
    .map(
      ({ userId, name, minutes, billableMinutes }): Person => ({
        userId,
        name,
        position: null,
        weeklyMinutes: null,
        hourlyCost: null,
        minutes,
        billableMinutes,
        targetMinutes: null,
      })
    )
  return { people: [...people, ...former] }
}

/** Working time and cost of someone in the team. */
export async function saveCapacity(
  db: Database,
  staff: Staff,
  userId: string,
  input: CapacityInput
) {
  const [found] = await db
    .select({ id: member.id })
    .from(member)
    .where(and(eq(member.userId, userId), eq(member.organizationId, staff.organizationId)))
  if (!found) throw new ControllingError("NOT_FOUND")
  await db
    .insert(staffCapacity)
    .values({ organizationId: staff.organizationId, userId, ...input })
    .onConflictDoUpdate({
      target: [staffCapacity.organizationId, staffCapacity.userId],
      set: input,
    })
}

/** As of today, whatever the period. */
export async function getReceivables(db: Database, staff: Staff): Promise<Receivables> {
  const today = getToday()
  const rows = await db
    .select({
      id: invoice.id,
      number: sql<string>`coalesce(${invoice.number}, '')`,
      kind: invoice.kind,
      clientId: client.id,
      clientName: client.name,
      caseReference: legalCase.reference,
      dueOn: sql<string>`${invoice.dueOn}::text`,
      daysOverdue: sql<number>`greatest(${today}::date - ${invoice.dueOn}, 0)::int`,
      open,
    })
    .from(invoice)
    .innerJoin(legalCase, eq(legalCase.id, invoice.caseId))
    .innerJoin(client, eq(client.id, invoice.clientId))
    .where(and(eq(invoice.organizationId, staff.organizationId), sql`${open} <> 0`))
    .orderBy(asc(invoice.dueOn), asc(invoice.number))
  const invoices = rows.filter((row) => row.open > 0)
  return {
    open: sum(invoices, (row) => row.open),
    overdue: sum(
      invoices.filter((row) => row.daysOverdue),
      (row) => row.open
    ),
    credit: -sum(
      rows.filter((row) => row.open < 0),
      (row) => row.open
    ),
    byAge: ageGroups.map((group) => {
      const found = invoices.filter((row) => getAgeGroup(row.daysOverdue) === group)
      return { group, open: sum(found, (row) => row.open), count: found.length }
    }),
    invoices,
  }
}

/** Every case with time or fees in the period, or with something still to be billed. */
export async function getCases(
  db: Database,
  staff: Staff,
  range: Range
): Promise<{ cases: CaseFigures[]; unassignedMinutes: number }> {
  const { from, to } = untilToday(range, getToday())
  const fee = selectFees(db, staff)
  const inRange = between(timeEntry.performedOn, from, to)
  const isUnbilled = and(
    eq(timeEntry.billable, true),
    eq(billingTerms.model, "hourly"),
    or(isNull(timeEntry.invoiceId), eq(invoice.status, "draft"))
  )
  // Rounded like on the invoice.
  const value = sql`round(ceil(${timeEntry.minutes}::numeric / ${billingTerms.increment}) * ${billingTerms.increment} * ${timeEntry.hourlyRate} / 60)`
  const [cases, times, feesByCase, advances, [unassigned]] = await Promise.all([
    db
      .select({
        caseId: legalCase.id,
        reference: legalCase.reference,
        title: legalCase.title,
        clientId: client.id,
        clientName: client.name,
      })
      .from(legalCase)
      .innerJoin(client, eq(client.id, legalCase.clientId))
      .where(eq(legalCase.organizationId, staff.organizationId))
      .orderBy(desc(legalCase.year), desc(legalCase.number)),
    db
      .select({
        caseId: timeEntry.caseId,
        minutes: sql<number>`coalesce(sum(${timeEntry.minutes}) filter (where ${inRange}), 0)::int`,
        billableMinutes: sql<number>`coalesce(sum(${timeEntry.minutes}) filter (where ${inRange} and ${timeEntry.billable}), 0)::int`,
        cost: sql<number>`coalesce(round(sum(${timeEntry.minutes}::bigint * ${staffCapacity.hourlyCost}) filter (where ${inRange}) / 60.0), 0)::float8`,
        hasUnknownCost: sql<boolean>`coalesce(bool_or(${staffCapacity.hourlyCost} is null) filter (where ${inRange}), false)`,
        unbilled: sql<number>`coalesce(sum(${value}) filter (where ${isUnbilled}), 0)::float8`,
      })
      .from(timeEntry)
      .innerJoin(legalCase, eq(legalCase.id, timeEntry.caseId))
      .leftJoin(billingTerms, eq(billingTerms.caseId, timeEntry.caseId))
      .leftJoin(invoice, eq(invoice.id, timeEntry.invoiceId))
      .leftJoin(
        staffCapacity,
        and(
          eq(staffCapacity.userId, timeEntry.userId),
          eq(staffCapacity.organizationId, legalCase.organizationId)
        )
      )
      .where(eq(legalCase.organizationId, staff.organizationId))
      .groupBy(timeEntry.caseId),
    db
      .select({ caseId: fee.caseId, fees: sql<number>`sum(${fee.fees})` })
      .from(fee)
      .where(between(fee.issuedOn, from, to))
      .groupBy(fee.caseId),
    selectAdvances(db, staff),
    db
      .select({ minutes: sql<number>`coalesce(sum(${timeEntry.minutes}), 0)::int` })
      .from(timeEntry)
      .innerJoin(client, eq(client.id, timeEntry.clientId))
      .where(
        and(
          eq(client.organizationId, staff.organizationId),
          isNull(timeEntry.caseId),
          inRange
        )
      ),
  ])
  const timeOf = new Map(times.map((row) => [row.caseId, row]))
  const feesOf = new Map(feesByCase.map((row) => [row.caseId, row.fees]))
  const advancesOf = new Map(advances.map((row) => [row.caseId, row.advances]))
  return {
    unassignedMinutes: unassigned.minutes,
    cases: cases
      .map((row) => {
        const time = timeOf.get(row.caseId)
        return {
          ...row,
          minutes: time?.minutes ?? 0,
          billableMinutes: time?.billableMinutes ?? 0,
          fees: feesOf.get(row.caseId) ?? 0,
          cost: time?.hasUnknownCost ? null : (time?.cost ?? 0),
          unbilled: time?.unbilled ?? 0,
          advances: advancesOf.get(row.caseId) ?? 0,
        }
      })
      .filter((row) => row.minutes || row.fees || row.unbilled || row.advances),
  }
}

export async function getStatistics(
  db: Database,
  staff: Staff,
  range: Range
): Promise<Statistics> {
  const { from, to } = untilToday(range, getToday())
  const ofKanzlei = eq(legalCase.organizationId, staff.organizationId)
  const wasOpened = between(legalCase.openedOn, from, to)
  const wasClosed = and(eq(legalCase.status, "closed"), between(legalCase.closedOn, from, to))
  const lastPaidOn = sql<string>`max(${invoicePayment.paidOn})`
  const paid = db
    .select({
      days: sql<number>`(${lastPaidOn} - ${invoice.issuedOn})`.as("days"),
      paidOn: lastPaidOn.as("last_paid_on"),
    })
    .from(invoice)
    .innerJoin(
      invoicePayment,
      and(eq(invoicePayment.invoiceId, invoice.id), isNull(invoicePayment.reversedAt))
    )
    .where(
      and(
        eq(invoice.organizationId, staff.organizationId),
        isPayable,
        sql`${invoice.due} > 0`,
        sql`${received} >= ${invoice.due}`
      )
    )
    .groupBy(invoice.id)
    .as("paid")
  // Clients have no day of their own; their record was created at this moment.
  const createdOn = sql`(${client.createdAt} at time zone 'utc' at time zone 'Europe/Berlin')::date`
  const [[clients], [cases], byArea, byActivity, [payment]] = await Promise.all([
    db
      .select({ count: count() })
      .from(client)
      .where(
        and(
          eq(client.organizationId, staff.organizationId),
          // Inquiries are no clients yet.
          ne(client.status, "prospect"),
          between(createdOn, from, to)
        )
      ),
    db
      .select({
        opened: sql<number>`count(*) filter (where ${wasOpened})::int`,
        closed: sql<number>`count(*) filter (where ${wasClosed})::int`,
        open: sql<number>`count(*) filter (where ${ne(legalCase.status, "closed")})::int`,
        averageDays: sql<number | null>`round(avg(${legalCase.closedOn} - ${legalCase.openedOn}) filter (where ${wasClosed}))::int`,
      })
      .from(legalCase)
      .where(ofKanzlei),
    db
      .select({ area: legalCase.area, opened: count() })
      .from(legalCase)
      .where(and(ofKanzlei, wasOpened))
      .groupBy(legalCase.area)
      .orderBy(desc(count()), asc(legalCase.area)),
    db
      .select({
        activity: timeEntry.activity,
        minutes: sql<number>`sum(${timeEntry.minutes})::int`,
      })
      .from(timeEntry)
      .leftJoin(legalCase, eq(legalCase.id, timeEntry.caseId))
      .innerJoin(client, eq(client.id, timeOwnerId))
      .where(
        and(
          eq(client.organizationId, staff.organizationId),
          between(timeEntry.performedOn, from, to)
        )
      )
      .groupBy(timeEntry.activity)
      .orderBy(desc(sql`sum(${timeEntry.minutes})`)),
    db
      .select({
        count: count(),
        averageDays: sql<number | null>`round(avg(${paid.days}))::int`,
      })
      .from(paid)
      .where(between(paid.paidOn, from, to)),
  ])
  return {
    newClients: clients.count,
    openedCases: cases.opened,
    closedCases: cases.closed,
    openCases: cases.open,
    averageCaseDays: cases.averageDays,
    averagePaymentDays: payment.averageDays,
    paidInvoices: payment.count,
    byArea,
    byActivity,
  }
}
