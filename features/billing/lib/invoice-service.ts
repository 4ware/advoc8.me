import { isDeepStrictEqual } from "node:util"
import { and, asc, count, desc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm"
import type { AnyPgColumn } from "drizzle-orm/pg-core"
import {
  findCase,
  findSettings,
  findTerms,
  logBilling,
  openCase,
} from "@/features/billing/lib/billing-access"
import { BillingError } from "@/features/billing/lib/billing-error"
import type { InvoiceSnapshot } from "@/features/billing/lib/billing-schema"
import {
  calculateInvoice,
  getTimeAmount,
  roundUp,
  splitReceived,
} from "@/features/billing/lib/calculate"
import { renderInvoice, type PrintedInvoice } from "@/features/billing/lib/render-invoice"
import { assignTimes } from "@/features/billing/lib/time-service"
import {
  INVOICE_LIST_LIMIT,
  invoiceKindLabels,
  VAT_RATE,
  type CreateInvoiceValues,
  type Deduction,
  type DraftInput,
  type InvoiceCalculation,
  type InvoiceDetail,
  type InvoiceItem,
  type InvoiceQuery,
  type PaymentInput,
  type Terms,
  type TimeLine,
} from "@/features/billing/types/billing"
import type { Staff, Transaction } from "@/features/clients/lib/client-access"
import { getToday } from "@/features/clients/lib/retention"
import { createDocument } from "@/features/documents/lib/document-service"
import { toFileName } from "@/features/documents/lib/file-type"
import type { PortalInvoice } from "@/features/portal/types/portal"
import { addDays } from "@/lib/day"
import type { Database } from "@/lib/db"
import {
  client,
  document,
  documentVersion,
  invoice,
  invoiceCounter,
  invoicePayment,
  legalCase,
  organization,
  timeEntry,
} from "@/lib/db/schema"
import { formatMoney } from "@/lib/money"

type Invoice = typeof invoice.$inferSelect
type Reader = Database | Transaction

// Lists

/** Without a join, Drizzle leaves out the table, and `id` would mean the payment's. */
const qualified = (column: AnyPgColumn) =>
  sql`${column.table}.${sql.identifier(column.name)}`

export const received = sql<number>`coalesce((
  select sum(${invoicePayment.amount}) from ${invoicePayment}
  where ${qualified(invoicePayment.invoiceId)} = ${qualified(invoice.id)}
  and ${qualified(invoicePayment.reversedAt)} is null
), 0)::float8`

/** Only these can be paid; a settled advance lives on in the final invoice. */
export const isPayable = and(
  eq(invoice.status, "issued"),
  sql`${invoice.kind} <> 'cancellation'`,
  isNull(invoice.settledById)
)
export const open = sql<number>`(case when ${isPayable} then ${invoice.due} - ${received} else 0 end)::float8`
const isOverdue = (today: string) => sql<boolean>`(${open} > 0 and ${invoice.dueOn} < ${today})`

const selectInvoices = (db: Reader) =>
  db
    .select({
      id: invoice.id,
      number: invoice.number,
      kind: invoice.kind,
      status: invoice.status,
      caseId: invoice.caseId,
      caseReference: legalCase.reference,
      caseTitle: legalCase.title,
      clientId: client.id,
      clientName: client.name,
      issuedOn: invoice.issuedOn,
      dueOn: invoice.dueOn,
      due: invoice.due,
      received,
      open,
      isOverdue: isOverdue(getToday()),
    })
    .from(invoice)
    .innerJoin(legalCase, eq(legalCase.id, invoice.caseId))
    .innerJoin(client, eq(client.id, invoice.clientId))

export async function listInvoices(
  db: Database,
  staff: Staff,
  { view, caseId, search }: InvoiceQuery
) {
  const pattern = search ? `%${search.replace(/[\\%_]/g, "\\$&")}%` : null
  const where = and(
    eq(invoice.organizationId, staff.organizationId),
    caseId ? eq(invoice.caseId, caseId) : undefined,
    view === "open" ? sql`${open} <> 0` : undefined,
    pattern
      ? or(
          sql`${invoice.number} ilike ${pattern}`,
          sql`${client.name} ilike ${pattern}`,
          sql`${legalCase.reference} ilike ${pattern}`,
          sql`${legalCase.title} ilike ${pattern}`
        )
      : undefined
  )
  const [invoices, [sums]] = await Promise.all([
    selectInvoices(db)
      .where(where)
      .orderBy(
        // Drafts first, then what is due longest or was issued last.
        desc(eq(invoice.status, "draft")),
        view === "open" ? asc(invoice.dueOn) : desc(invoice.issuedOn),
        desc(invoice.number),
        desc(invoice.createdAt)
      )
      .limit(INVOICE_LIST_LIMIT),
    db
      .select({
        total: count(),
        openSum: sql<number>`coalesce(sum(greatest(${open}, 0)), 0)::float8`,
        overdueSum: sql<number>`coalesce(sum(${open}) filter (where ${isOverdue(getToday())}), 0)::float8`,
      })
      .from(invoice)
      .innerJoin(legalCase, eq(legalCase.id, invoice.caseId))
      .innerJoin(client, eq(client.id, invoice.clientId))
      .where(where),
  ])
  return { invoices, ...sums }
}

/**
 * For the portal, which checks who may see these clients: issued invoices whose PDF
 * was shared. Drafts have none.
 */
export async function listSharedInvoices(db: Database, clientIds: string[]) {
  const rows = await db
    .select({ invoice, received, open, isOverdue: isOverdue(getToday()), document, documentVersion })
    .from(invoice)
    .innerJoin(document, eq(document.id, invoice.documentId))
    .innerJoin(
      documentVersion,
      and(
        eq(documentVersion.documentId, document.id),
        eq(documentVersion.number, document.sharedVersion)
      )
    )
    .where(and(inArray(invoice.clientId, clientIds), ne(invoice.status, "draft")))
    .orderBy(desc(invoice.issuedOn), desc(invoice.number))
  return rows.map(({ invoice: row, ...item }) => ({
    clientId: row.clientId,
    invoice: {
      id: row.id,
      number: row.number ?? "",
      kind: row.kind,
      state: getState(row, item),
      issuedOn: row.issuedOn ?? "",
      dueOn: row.dueOn,
      due: row.due,
      received: item.received,
      open: item.open,
      file: {
        id: item.document.id,
        title: item.document.title,
        fileName: item.documentVersion.fileName,
        fileType: item.documentVersion.fileType,
        size: item.documentVersion.size,
        sharedAt: item.document.sharedAt?.getTime() ?? 0,
        fromClient: false,
      },
    } satisfies PortalInvoice,
  }))
}

function getState(
  row: Invoice,
  sums: { open: number; isOverdue: boolean }
): PortalInvoice["state"] {
  if (row.status === "cancelled") return "cancelled"
  if (row.kind === "cancellation") return "cancellation"
  if (row.settledById) return "settled"
  if (sums.isOverdue) return "overdue"
  return sums.open > 0 ? "open" : sums.open < 0 ? "credit" : "paid"
}

// What a draft adds up to

const toTimeLine = (entry: typeof timeEntry.$inferSelect, increment: number): TimeLine => {
  const minutes = roundUp(entry.minutes, increment)
  return {
    id: entry.id,
    performedOn: entry.performedOn,
    activity: entry.activity,
    description: entry.description,
    userName: entry.userName,
    minutes,
    hourlyRate: entry.hourlyRate,
    amount: getTimeAmount(minutes, entry.hourlyRate),
  }
}

/** Times on the draft and those that could be added. */
async function findTimes(db: Reader, draft: Invoice, terms: Terms) {
  if (draft.kind === "advance") return { onInvoice: [], available: [] }
  const canAdd = terms.model === "hourly"
  const rows = await db
    .select()
    .from(timeEntry)
    .where(
      and(
        eq(timeEntry.caseId, draft.caseId),
        eq(timeEntry.billable, true),
        canAdd
          ? or(isNull(timeEntry.invoiceId), eq(timeEntry.invoiceId, draft.id))
          : eq(timeEntry.invoiceId, draft.id)
      )
    )
    .orderBy(asc(timeEntry.performedOn), asc(timeEntry.createdAt), asc(timeEntry.id))
  return {
    onInvoice: rows
      .filter(({ invoiceId }) => invoiceId === draft.id)
      .map((row) => toTimeLine(row, terms.increment)),
    available: rows.map((row) => toTimeLine(row, terms.increment)),
  }
}

/** Advances a final invoice has to deduct (§ 14 Abs. 5 UStG): what was received, with its VAT. */
async function findAdvances(db: Reader, caseId: string) {
  const rows = await db
    .select({ invoice, received })
    .from(invoice)
    .where(and(eq(invoice.caseId, caseId), eq(invoice.kind, "advance"), isPayable))
    .orderBy(asc(invoice.number))
  return {
    ids: rows.map((row) => row.invoice.id),
    deductions: rows.flatMap(({ invoice: advance, received: amount }): Deduction[] =>
      amount && advance.snapshot && advance.number && advance.issuedOn
        ? [
            {
              invoiceId: advance.id,
              number: advance.number,
              issuedOn: advance.issuedOn,
              ...splitReceived(amount, advance.snapshot.calculation),
            },
          ]
        : []
    ),
  }
}

async function calculateDraft(db: Reader, staff: Staff, draft: Invoice) {
  const [settings, terms] = [
    await findSettings(db, staff),
    await findTerms(db, draft.caseId),
  ]
  const times = await findTimes(db, draft, terms)
  const advances =
    draft.kind === "final" ? await findAdvances(db, draft.caseId) : { ids: [], deductions: [] }
  return {
    settings,
    terms,
    times,
    advanceIds: advances.ids,
    calculation: calculateInvoice({
      items: draft.items,
      times: times.onInvoice,
      vatRate: settings?.vatMode === "small-business" ? 0 : VAT_RATE,
      deductions: advances.deductions,
    }),
  }
}

// Reading one

async function findInvoice(db: Reader, staff: Staff, invoiceId: string) {
  const [row] = await db
    .select()
    .from(invoice)
    .where(and(eq(invoice.id, invoiceId), eq(invoice.organizationId, staff.organizationId)))
  if (!row) throw new BillingError("NOT_FOUND")
  return row
}

const toReference = (row: { id: string; number: string | null } | undefined) =>
  row?.number ? { id: row.id, number: row.number } : null

export async function getInvoice(
  db: Database,
  staff: Staff,
  invoiceId: string
): Promise<InvoiceDetail> {
  const row = await findInvoice(db, staff, invoiceId)
  const [[item], draft, payments, linked, { client: owner, legalCase: matter }] =
    await Promise.all([
      selectInvoices(db).where(eq(invoice.id, invoiceId)),
      calculateDraft(db, staff, row),
      db
        .select()
        .from(invoicePayment)
        .where(eq(invoicePayment.invoiceId, invoiceId))
        .orderBy(asc(invoicePayment.paidOn), asc(invoicePayment.createdAt)),
      db
        .select({ id: invoice.id, number: invoice.number, cancelsId: invoice.cancelsId })
        .from(invoice)
        .where(
          or(
            eq(invoice.cancelsId, invoiceId),
            row.cancelsId ? eq(invoice.id, row.cancelsId) : undefined,
            row.settledById ? eq(invoice.id, row.settledById) : undefined
          )
        ),
      findCase(db, staff, row.caseId),
    ])
  if (!item) throw new BillingError("NOT_FOUND")
  const { settings, terms, times } = draft
  const isDraft = row.status === "draft"
  const calculation = row.snapshot?.calculation ?? draft.calculation
  return {
    ...item,
    due: calculation.due,
    draft: isDraft
      ? {
          items: row.items,
          entryIds: times.onInvoice.map(({ id }) => id),
          serviceFrom: row.serviceFrom ?? "",
          serviceTo: row.serviceTo ?? "",
          introduction: row.introduction,
        }
      : null,
    availableTimes: isDraft ? times.available : [],
    calculation,
    serviceFrom: row.serviceFrom ?? "",
    serviceTo: row.serviceTo ?? "",
    introduction: row.introduction,
    terms,
    caseOpenedOn: matter.openedOn,
    isCompany: owner.type === "company",
    hasSettings: settings !== null,
    hasAddress: hasAddress(owner),
    payments: payments.map(({ id, amount, paidOn, note, createdBy, reversedBy }) => ({
      id,
      amount,
      paidOn,
      note,
      createdBy,
      reversedBy,
    })),
    documentId: row.documentId,
    cancelReason: row.cancelReason,
    related: toReference(
      linked.find(({ id, cancelsId }) => cancelsId === invoiceId || id === row.cancelsId)
    ),
    settledBy: toReference(linked.find(({ id }) => id === row.settledById)),
  }
}

// Drafts

/** A first suggestion; everything can be changed in the draft. */
function suggestItems(kind: CreateInvoiceValues["kind"], terms: Terms): InvoiceItem[] {
  if (terms.model === "rvg" && terms.disputeValue) {
    return [
      { type: "value-fee", vv: "2300", value: terms.disputeValue, rate: 130, note: "" },
      { type: "postal" },
    ]
  }
  if (kind === "advance") {
    return [{ type: "custom", label: "Vorschuss nach § 9 RVG", amount: 0, taxable: true }]
  }
  if (terms.model === "flat") {
    return [
      {
        type: "custom",
        label: "Pauschale laut Vergütungsvereinbarung",
        amount: terms.flatFee,
        taxable: true,
      },
    ]
  }
  return []
}

export function createInvoice(
  db: Database,
  staff: Staff,
  { caseId, kind }: CreateInvoiceValues
) {
  return db.transaction(async (tx) => {
    const target = await openCase(tx, staff, caseId)
    const terms = await findTerms(tx, caseId)
    if (kind === "interim" && terms.model !== "hourly") {
      throw new BillingError("INTERIM_NOT_HOURLY")
    }
    const times =
      kind !== "advance" && terms.model === "hourly"
        ? await tx
            .select({ id: timeEntry.id, performedOn: timeEntry.performedOn })
            .from(timeEntry)
            .where(
              and(
                eq(timeEntry.caseId, caseId),
                eq(timeEntry.billable, true),
                isNull(timeEntry.invoiceId)
              )
            )
            .orderBy(asc(timeEntry.performedOn))
        : []
    const [created] = await tx
      .insert(invoice)
      .values({
        organizationId: staff.organizationId,
        clientId: target.owner.id,
        caseId,
        kind,
        items: suggestItems(kind, terms),
        serviceFrom: times[0]?.performedOn ?? null,
        serviceTo: times.at(-1)?.performedOn ?? null,
        createdBy: staff.name,
      })
      .returning({ id: invoice.id })
    await assignTimes(
      tx,
      caseId,
      created.id,
      times.map(({ id }) => id)
    )
    await logBilling(tx, staff, target, "invoice-drafted", invoiceKindLabels[kind])
    return created
  })
}

/** Locks client, case and invoice, in this order. */
async function openInvoice(tx: Transaction, staff: Staff, invoiceId: string) {
  const { caseId } = await findInvoice(tx, staff, invoiceId)
  const target = await openCase(tx, staff, caseId)
  const [row] = await tx.select().from(invoice).where(eq(invoice.id, invoiceId)).for("update")
  if (!row) throw new BillingError("NOT_FOUND")
  return { target, row }
}

async function openDraft(tx: Transaction, staff: Staff, invoiceId: string) {
  const opened = await openInvoice(tx, staff, invoiceId)
  if (opened.row.status !== "draft") throw new BillingError("NOT_A_DRAFT")
  return opened
}

export function saveDraft(
  db: Database,
  staff: Staff,
  invoiceId: string,
  { entryIds, serviceFrom, serviceTo, ...input }: DraftInput
) {
  return db.transaction(async (tx) => {
    const { row } = await openDraft(tx, staff, invoiceId)
    await tx
      .update(invoice)
      .set({ ...input, serviceFrom: serviceFrom || null, serviceTo: serviceTo || null })
      .where(eq(invoice.id, invoiceId))
    if (row.kind === "advance" && entryIds.length) throw new BillingError("TIMES_CHANGED")
    await assignTimes(tx, row.caseId, invoiceId, entryIds)
  })
}

export function discardDraft(db: Database, staff: Staff, invoiceId: string) {
  return db.transaction(async (tx) => {
    const { target, row } = await openDraft(tx, staff, invoiceId)
    // Its times become free again.
    await tx.delete(invoice).where(eq(invoice.id, invoiceId))
    await logBilling(tx, staff, target, "invoice-discarded", invoiceKindLabels[row.kind])
  })
}

// Issuing

const formatNumber = (year: number, last: number) => `${year}-${String(last).padStart(4, "0")}`

async function peekNumber(db: Database, staff: Staff, today: string) {
  const year = Number(today.slice(0, 4))
  const [row] = await db
    .select({ last: invoiceCounter.last })
    .from(invoiceCounter)
    .where(
      and(eq(invoiceCounter.organizationId, staff.organizationId), eq(invoiceCounter.year, year))
    )
  return formatNumber(year, (row?.last ?? 0) + 1)
}

async function takeNumber(tx: Transaction, staff: Staff, today: string) {
  const year = Number(today.slice(0, 4))
  const [{ last }] = await tx
    .insert(invoiceCounter)
    .values({ organizationId: staff.organizationId, year, last: 1 })
    .onConflictDoUpdate({
      target: [invoiceCounter.organizationId, invoiceCounter.year],
      set: { last: sql`${invoiceCounter.last} + 1` },
    })
    .returning({ last: invoiceCounter.last })
  return formatNumber(year, last)
}

/** So the invoice can be found without reading the PDF again. */
const toSearchText = (title: string, { introduction, snapshot }: Omit<PrintedInvoice, "number" | "issuedOn">) =>
  [
    title,
    snapshot.recipient.name,
    snapshot.caseReference,
    snapshot.caseTitle,
    introduction,
    ...snapshot.calculation.lines.map(({ vv, label }) => `${vv} ${label}`.trim()),
    ...snapshot.calculation.times.map(({ description }) => description),
  ]
    .filter(Boolean)
    .join("\n")

/** Another invoice took the number while the PDF was being made. */
class NumberTaken extends Error {}

/**
 * The number is printed on the PDF, but given out only in the transaction that
 * saves it. That way a failure leaves no gap; if someone was faster, it starts over.
 */
async function storeInvoice(
  db: Database,
  staff: Staff,
  { clientId, caseId }: Pick<Invoice, "clientId" | "caseId">,
  today: string,
  content: Omit<PrintedInvoice, "number" | "issuedOn">,
  save: (tx: Transaction, number: string, documentId: string) => Promise<void>
) {
  for (let attempt = 1; ; attempt++) {
    const number = await peekNumber(db, staff, today)
    const title = `${invoiceKindLabels[content.kind]} ${number}`
    const data = await renderInvoice({ ...content, number, issuedOn: today })
    try {
      await createDocument(
        db,
        staff,
        { title, category: "invoice", clientId, caseId },
        {
          data,
          fileName: toFileName(title, "pdf"),
          fileType: "application/pdf",
          size: data.length,
          text: toSearchText(title, content),
          textStatus: "done",
        },
        async (tx, documentId) => {
          if ((await takeNumber(tx, staff, today)) !== number) throw new NumberTaken()
          await save(tx, number, documentId)
        }
      )
      return
    } catch (error) {
      if (!(error instanceof NumberTaken) || attempt === 5) throw error
    }
  }
}

const hasAddress = ({ street, postalCode, city }: typeof client.$inferSelect) =>
  Boolean(street.trim() && postalCode.trim() && city.trim())

/** Everything that gets printed, checked for what the law asks for. */
async function prepareInvoice(db: Reader, staff: Staff, draft: Invoice, today: string) {
  const { client: owner, legalCase: matter } = await findCase(db, staff, draft.caseId)
  const { settings, calculation, advanceIds } = await calculateDraft(db, staff, draft)
  if (!settings) throw new BillingError("SETTINGS_MISSING")
  if (!hasAddress(owner)) throw new BillingError("ADDRESS_MISSING")
  if (calculation.gross <= 0) throw new BillingError("EMPTY")
  const { serviceFrom, serviceTo } = draft
  if (draft.kind !== "advance" && (!serviceFrom || !serviceTo)) {
    throw new BillingError("PERIOD_MISSING")
  }
  if (serviceFrom && serviceTo && serviceFrom > serviceTo) throw new BillingError("PERIOD_MISSING")
  if (draft.kind !== "advance" && serviceTo && serviceTo > today) {
    throw new BillingError("INVALID_DATE")
  }
  const [{ name }] = await db
    .select({ name: organization.name })
    .from(organization)
    .where(eq(organization.id, staff.organizationId))
  const { street, postalCode, city, taxNumber, accountHolder, iban, bankName } = settings
  const snapshot: InvoiceSnapshot = {
    sender: {
      name,
      street,
      postalCode,
      city,
      taxNumber,
      isSmallBusiness: settings.vatMode === "small-business",
      accountHolder,
      iban,
      bankName,
    },
    recipient: {
      name: owner.name,
      street: owner.street,
      postalCode: owner.postalCode,
      city: owner.city,
      country: owner.country,
    },
    caseReference: matter.reference,
    caseTitle: matter.title,
    calculation,
    cancels: null,
  }
  return {
    advanceIds,
    content: {
      kind: draft.kind,
      dueOn: addDays(today, settings.paymentDays),
      serviceFrom: serviceFrom ?? "",
      serviceTo: serviceTo ?? "",
      introduction: draft.introduction,
      snapshot,
    },
  }
}

export async function issueInvoice(
  db: Database,
  staff: Staff,
  invoiceId: string,
  expectedDue: number
) {
  const today = getToday()
  const draft = await findInvoice(db, staff, invoiceId)
  if (draft.status !== "draft") throw new BillingError("NOT_A_DRAFT")
  const { content } = await prepareInvoice(db, staff, draft, today)
  if (content.snapshot.calculation.due !== expectedDue) throw new BillingError("CHANGED")

  await storeInvoice(db, staff, draft, today, content, async (tx, number, documentId) => {
    const { target, row } = await openDraft(tx, staff, invoiceId)
    // The PDF was made outside the transaction: it must still be right.
    const current = await prepareInvoice(tx, staff, row, today)
    if (!isDeepStrictEqual(current.content, content)) throw new BillingError("CHANGED")
    await tx
      .update(invoice)
      .set({
        status: "issued",
        number,
        issuedOn: today,
        dueOn: content.dueOn,
        due: expectedDue,
        snapshot: content.snapshot,
        documentId,
      })
      .where(eq(invoice.id, invoiceId))
    if (current.advanceIds.length) {
      await tx
        .update(invoice)
        .set({ settledById: invoiceId })
        .where(inArray(invoice.id, current.advanceIds))
    }
    await logBilling(
      tx,
      staff,
      target,
      "invoice-issued",
      `${invoiceKindLabels[row.kind]} ${number}, ${formatMoney(expectedDue)}`
    )
  })
}

// Cancelling

/** The same invoice with all amounts the other way round. */
const negate = (calculation: InvoiceCalculation): InvoiceCalculation => ({
  ...calculation,
  lines: calculation.lines.map((line) => ({ ...line, amount: -line.amount })),
  times: calculation.times.map((time) => ({ ...time, amount: -time.amount })),
  taxableNet: -calculation.taxableNet,
  untaxedNet: -calculation.untaxedNet,
  vat: -calculation.vat,
  gross: -calculation.gross,
  deductions: calculation.deductions.map(({ net, vat, gross, ...rest }) => ({
    ...rest,
    net: -net,
    vat: -vat,
    gross: -gross,
  })),
  due: -calculation.due,
})

function checkCancellable(row: Invoice) {
  if (row.status !== "issued" || row.kind === "cancellation" || !row.snapshot) {
    throw new BillingError("NOT_ISSUED")
  }
  if (row.settledById) throw new BillingError("SETTLED")
  return row.snapshot
}

/** Cancels an issued invoice with one of its own; its times and advances become free again. */
export async function cancelInvoice(
  db: Database,
  staff: Staff,
  invoiceId: string,
  reason: string
) {
  const today = getToday()
  const original = await findInvoice(db, staff, invoiceId)
  const printed = checkCancellable(original)
  const snapshot: InvoiceSnapshot = {
    ...printed,
    calculation: negate(printed.calculation),
    cancels: { number: original.number ?? "", issuedOn: original.issuedOn ?? "" },
  }
  const content = {
    kind: "cancellation" as const,
    dueOn: "",
    serviceFrom: original.serviceFrom ?? "",
    serviceTo: original.serviceTo ?? "",
    introduction: "",
    snapshot,
  }
  const id = crypto.randomUUID()
  await storeInvoice(db, staff, original, today, content, async (tx, number, documentId) => {
    const { target, row } = await openInvoice(tx, staff, invoiceId)
    checkCancellable(row)
    const payments = await tx
      .select({ id: invoicePayment.id })
      .from(invoicePayment)
      .where(and(eq(invoicePayment.invoiceId, invoiceId), isNull(invoicePayment.reversedAt)))
    if (payments.length) throw new BillingError("HAS_PAYMENTS")
    await tx.insert(invoice).values({
      id,
      organizationId: staff.organizationId,
      clientId: row.clientId,
      caseId: row.caseId,
      kind: "cancellation",
      status: "issued",
      number,
      items: [],
      serviceFrom: row.serviceFrom,
      serviceTo: row.serviceTo,
      issuedOn: today,
      due: snapshot.calculation.due,
      snapshot,
      documentId,
      cancelsId: invoiceId,
      cancelReason: reason,
      createdBy: staff.name,
    })
    await tx
      .update(invoice)
      .set({ status: "cancelled", cancelReason: reason })
      .where(eq(invoice.id, invoiceId))
    await tx.update(timeEntry).set({ invoiceId: null }).where(eq(timeEntry.invoiceId, invoiceId))
    await tx
      .update(invoice)
      .set({ settledById: null })
      .where(eq(invoice.settledById, invoiceId))
    await logBilling(tx, staff, target, "invoice-cancelled", `${row.number} durch ${number}`)
  })
  return { id }
}

// Payments

async function openPayable(tx: Transaction, staff: Staff, invoiceId: string) {
  const opened = await openInvoice(tx, staff, invoiceId)
  const { status, kind, settledById } = opened.row
  if (status !== "issued" || kind === "cancellation") throw new BillingError("NOT_ISSUED")
  if (settledById) throw new BillingError("SETTLED")
  return opened
}

/** Never more paid back than came in, except for advances that were too high. */
async function checkBalance(tx: Transaction, row: Invoice) {
  const [{ total }] = await tx
    .select({ total: sql<number>`coalesce(sum(${invoicePayment.amount}), 0)::float8` })
    .from(invoicePayment)
    .where(and(eq(invoicePayment.invoiceId, row.id), isNull(invoicePayment.reversedAt)))
  if (total < Math.min(row.due, 0)) throw new BillingError("REFUND_TOO_HIGH")
}

export function addPayment(
  db: Database,
  staff: Staff,
  invoiceId: string,
  { kind, amount, ...input }: PaymentInput
) {
  if (input.paidOn > getToday()) throw new BillingError("INVALID_DATE")
  return db.transaction(async (tx) => {
    const { target, row } = await openPayable(tx, staff, invoiceId)
    const signed = kind === "received" ? amount : -amount
    await tx
      .insert(invoicePayment)
      .values({ ...input, invoiceId, amount: signed, createdBy: staff.name })
    await checkBalance(tx, row)
    await logBilling(
      tx,
      staff,
      target,
      "payment-added",
      `${formatMoney(signed)} auf ${row.number}`
    )
  })
}

export function reversePayment(
  db: Database,
  staff: Staff,
  invoiceId: string,
  paymentId: string
) {
  return db.transaction(async (tx) => {
    const { target, row } = await openPayable(tx, staff, invoiceId)
    const [reversed] = await tx
      .update(invoicePayment)
      .set({ reversedBy: staff.name, reversedAt: new Date() })
      .where(
        and(
          eq(invoicePayment.id, paymentId),
          eq(invoicePayment.invoiceId, invoiceId),
          isNull(invoicePayment.reversedAt)
        )
      )
      .returning({ amount: invoicePayment.amount })
    if (!reversed) throw new BillingError("NOT_FOUND")
    await checkBalance(tx, row)
    await logBilling(
      tx,
      staff,
      target,
      "payment-reversed",
      `${formatMoney(reversed.amount)} auf ${row.number}`
    )
  })
}
