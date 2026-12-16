import { and, asc, count, desc, eq, lt, sql } from "drizzle-orm"
import { AiError } from "@/features/ai/lib/ai-error"
import { analyzeText } from "@/features/ai/lib/analyze-text"
import type { Assistant } from "@/features/ai/lib/assistant"
import { getCalculation } from "@/features/ai/lib/suggestion"
import { writeDraft } from "@/features/ai/lib/write-draft"
import {
  DAILY_AI_LIMIT,
  MAX_AI_TEXT_LENGTH,
  SUGGESTION_LIST_LIMIT,
  type AiSettings,
  type AiSettingsInput,
  type DraftInput,
  type Suggestion,
} from "@/features/ai/types/ai"
import { legalAreaLabels } from "@/features/cases/types/case"
import { logAction, type Staff } from "@/features/clients/lib/client-access"
import { getToday } from "@/features/clients/lib/retention"
import { updateDocument } from "@/features/documents/lib/document-service"
import { fillText } from "@/features/documents/lib/template-service"
import { calculateDeadline } from "@/features/tasks/lib/deadline-calculator"
import { createTask } from "@/features/tasks/lib/task-service"
import type { TaskInput } from "@/features/tasks/types/task"
import type { Database } from "@/lib/db"
import {
  aiSettings,
  aiUsage,
  client,
  deadlineSuggestion,
  document,
  documentAnalysis,
  documentVersion,
  legalCase,
} from "@/lib/db/schema"

export type AiContext = { db: Database; assistant: Assistant | null }

async function findSettings(db: Database, staff: Staff) {
  const [row] = await db
    .select()
    .from(aiSettings)
    .where(eq(aiSettings.organizationId, staff.organizationId))
  return row as typeof row | undefined
}

export async function getSettings({ db, assistant }: AiContext, staff: Staff): Promise<AiSettings> {
  const [row, [usage]] = await Promise.all([
    findSettings(db, staff),
    db
      .select({ requests: aiUsage.requests })
      .from(aiUsage)
      .where(and(eq(aiUsage.organizationId, staff.organizationId), eq(aiUsage.day, getToday()))),
  ])
  const enabled = row?.enabled ?? false
  return {
    isConfigured: assistant !== null,
    isActive: assistant !== null && enabled,
    enabled,
    autoAnalyze: row?.autoAnalyze ?? false,
    autoCategory: row?.autoCategory ?? false,
    confirmedBy: row?.confirmedBy ?? "",
    confirmedAt: row?.confirmedAt?.getTime() ?? null,
    canManage: staff.canManage,
    requestsToday: usage?.requests ?? 0,
  }
}

export async function saveSettings(
  db: Database,
  staff: Staff,
  { enabled, autoAnalyze, autoCategory }: AiSettingsInput
) {
  if (!staff.canManage) throw new AiError("FORBIDDEN")
  const current = await findSettings(db, staff)
  const values = {
    enabled,
    autoAnalyze,
    autoCategory,
    // Whoever switches it on stands for it, until it is switched on again.
    ...(enabled && !current?.enabled
      ? { confirmedBy: staff.name, confirmedAt: new Date() }
      : {}),
  }
  await db
    .insert(aiSettings)
    .values({ organizationId: staff.organizationId, ...values })
    .onConflictDoUpdate({ target: aiSettings.organizationId, set: values })
}

/** Every request passes here: nothing leaves the Kanzlei unless it has agreed. */
async function requireSettings({ db, assistant }: AiContext, staff: Staff) {
  if (!assistant) throw new AiError("NOT_CONFIGURED")
  const settings = await findSettings(db, staff)
  if (!settings?.enabled) throw new AiError("DISABLED")
  return { assistant, settings }
}

/** Counts a request before it is sent, so parallel ones can't exceed the limit. */
async function countRequest(db: Database, staff: Staff) {
  const counted = await db
    .insert(aiUsage)
    .values({ organizationId: staff.organizationId, day: getToday(), requests: 1 })
    .onConflictDoUpdate({
      target: [aiUsage.organizationId, aiUsage.day],
      set: { requests: sql`${aiUsage.requests} + 1` },
      setWhere: lt(aiUsage.requests, DAILY_AI_LIMIT),
    })
    .returning({ requests: aiUsage.requests })
  if (!counted.length) throw new AiError("LIMIT_REACHED")
}

/** The current version of a document with its text, to hand it to the AI. */
async function readDocument(db: Database, staff: Staff, documentId: string) {
  const [row] = await db
    .select({ document, version: documentVersion, client })
    .from(document)
    .innerJoin(
      documentVersion,
      and(
        eq(documentVersion.documentId, document.id),
        eq(documentVersion.number, document.currentVersion)
      )
    )
    .leftJoin(client, eq(client.id, document.clientId))
    .where(and(eq(document.id, documentId), eq(document.organizationId, staff.organizationId)))
  if (!row) throw new AiError("NOT_FOUND")
  if (row.version.textStatus === "pending") throw new AiError("TEXT_NOT_READ")
  if (!row.version.text.trim()) throw new AiError("NO_TEXT")
  return row
}

/** Summary, category and dates of the current version. Replaces an earlier result. */
export async function analyzeDocument(context: AiContext, staff: Staff, documentId: string) {
  const { db } = context
  const { assistant, settings } = await requireSettings(context, staff)
  const { document: row, version, client: owner } = await readDocument(db, staff, documentId)
  await countRequest(db, staff)
  // Before the request: from here on the text may have left the Kanzlei.
  if (owner) await logAction(db, staff, owner, "document-analyzed")
  const { deadlines, isPartial, ...result } = await analyzeText(
    assistant,
    row.title,
    version.text
  )

  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ currentVersion: document.currentVersion })
      .from(document)
      .where(eq(document.id, documentId))
      .for("update")
    if (!current) throw new AiError("NOT_FOUND")
    if (current.currentVersion !== version.number) throw new AiError("VERSION_CHANGED")
    const values = {
      ...result,
      isPartial: isPartial || version.textStatus === "partial",
      model: assistant.model,
      createdBy: staff.name,
      createdAt: new Date(),
    }
    await tx
      .insert(documentAnalysis)
      .values({ ...values, documentId, version: version.number })
      .onConflictDoUpdate({
        target: [documentAnalysis.documentId, documentAnalysis.version],
        set: values,
      })

    // What someone has decided on stays and isn't suggested again.
    const isThisVersion = and(
      eq(deadlineSuggestion.documentId, documentId),
      eq(deadlineSuggestion.version, version.number)
    )
    await tx
      .delete(deadlineSuggestion)
      .where(and(isThisVersion, eq(deadlineSuggestion.status, "open")))
    const decided = await tx.select().from(deadlineSuggestion).where(isThisVersion)
    const isSame = (entry: (typeof deadlines)[number]) =>
      decided.some(
        (other) =>
          other.quote === entry.quote &&
          other.kind === entry.kind &&
          other.statedOn === entry.statedOn &&
          other.amount === entry.amount &&
          other.unit === entry.unit
      )
    const added = deadlines
      .map((entry, position) => ({ ...entry, position, documentId, version: version.number }))
      .filter((entry) => !isSame(entry))
    if (added.length) await tx.insert(deadlineSuggestion).values(added)
  })

  if (settings.autoCategory && row.category === "other" && result.category !== "other") {
    await updateDocument(
      db,
      { ...staff, name: "Automatische Einordnung" },
      documentId,
      {
        title: row.title,
        category: result.category,
        clientId: row.clientId ?? "",
        caseId: row.caseId ?? "",
      }
    )
  }
}

const selectSuggestions = (db: Database, organizationId: string) =>
  db
    .select({
      row: deadlineSuggestion,
      documentTitle: document.title,
      clientId: document.clientId,
      clientName: client.name,
      caseId: document.caseId,
    })
    .from(deadlineSuggestion)
    .innerJoin(
      document,
      and(
        eq(document.id, deadlineSuggestion.documentId),
        eq(document.organizationId, organizationId)
      )
    )
    .leftJoin(client, eq(client.id, document.clientId))
    .$dynamic()

type SuggestionRow = Awaited<ReturnType<typeof selectSuggestions>>[number]

function toSuggestion({ row, ...place }: SuggestionRow): Suggestion {
  const dates = { eventOn: row.eventOn ?? "", amount: row.amount, unit: row.unit }
  const calculation = getCalculation(dates)
  return {
    id: row.id,
    documentId: row.documentId,
    documentTitle: place.documentTitle,
    documentVersion: row.version,
    clientId: place.clientId ?? "",
    clientName: place.clientName,
    caseId: place.caseId ?? "",
    kind: row.kind,
    title: row.title,
    deadlineType: row.deadlineType,
    legalBasis: row.legalBasis,
    // Calculated here, never by the AI.
    dueOn: row.statedOn ?? (calculation ? calculateDeadline(calculation).dueOn : ""),
    dueTime: row.dueTime,
    ...dates,
    quote: row.quote,
    isQuoteFound: row.isQuoteFound,
    status: row.status,
    taskId: row.taskId,
    decidedBy: row.decidedBy,
  }
}

export async function getAnalysis(db: Database, staff: Staff, documentId: string) {
  const [found] = await db
    .select({ currentVersion: document.currentVersion })
    .from(document)
    .where(and(eq(document.id, documentId), eq(document.organizationId, staff.organizationId)))
  if (!found) throw new AiError("NOT_FOUND")
  const [[row], suggestions] = await Promise.all([
    db
      .select()
      .from(documentAnalysis)
      .where(
        and(
          eq(documentAnalysis.documentId, documentId),
          eq(documentAnalysis.version, found.currentVersion)
        )
      ),
    selectSuggestions(db, staff.organizationId)
      .where(eq(deadlineSuggestion.documentId, documentId))
      .orderBy(desc(deadlineSuggestion.version), asc(deadlineSuggestion.position)),
  ])
  return {
    analysis: row
      ? {
          version: row.version,
          title: row.title,
          category: row.category,
          summary: row.summary,
          keyPoints: row.keyPoints,
          isPartial: row.isPartial,
          model: row.model,
          createdBy: row.createdBy,
          createdAt: row.createdAt.getTime(),
        }
      : null,
    suggestions: suggestions.map(toSuggestion),
  }
}

/** What nobody has decided on yet, oldest first: those wait the longest. */
export async function listOpenSuggestions(db: Database, staff: Staff) {
  const isOpen = eq(deadlineSuggestion.status, "open")
  const [rows, [{ total }]] = await Promise.all([
    selectSuggestions(db, staff.organizationId)
      .where(isOpen)
      .orderBy(asc(deadlineSuggestion.createdAt), asc(deadlineSuggestion.position))
      .limit(SUGGESTION_LIST_LIMIT),
    db
      .select({ total: count() })
      .from(deadlineSuggestion)
      .innerJoin(document, eq(document.id, deadlineSuggestion.documentId))
      .where(and(isOpen, eq(document.organizationId, staff.organizationId))),
  ])
  return { suggestions: rows.map(toSuggestion), total }
}

/** For the form that takes a suggestion over; null if it is gone or decided. */
export async function findOpenSuggestion(
  db: Database,
  organizationId: string,
  suggestionId: string
) {
  const [row] = await selectSuggestions(db, organizationId).where(
    and(eq(deadlineSuggestion.id, suggestionId), eq(deadlineSuggestion.status, "open"))
  )
  return row ? toSuggestion(row) : null
}

async function requireOpenSuggestion(db: Database, staff: Staff, suggestionId: string) {
  const [row] = await selectSuggestions(db, staff.organizationId).where(eq(deadlineSuggestion.id, suggestionId))
  if (!row) throw new AiError("NOT_FOUND")
  if (row.row.status !== "open") throw new AiError("ALREADY_DECIDED")
}

const isOpenSuggestion = (suggestionId: string) =>
  and(eq(deadlineSuggestion.id, suggestionId), eq(deadlineSuggestion.status, "open"))

/**
 * Enters a checked suggestion as a normal deadline or appointment, with the
 * values from the form. Someone else still has to verify a deadline.
 */
export async function acceptSuggestion(
  db: Database,
  staff: Staff,
  suggestionId: string,
  input: TaskInput
) {
  await requireOpenSuggestion(db, staff, suggestionId)
  return createTask(db, staff, input, async (tx, taskId) => {
    const accepted = await tx
      .update(deadlineSuggestion)
      .set({ status: "accepted", taskId, decidedBy: staff.name, decidedAt: new Date() })
      .where(isOpenSuggestion(suggestionId))
      .returning({ id: deadlineSuggestion.id })
    // Someone was faster: the task isn't saved a second time.
    if (!accepted.length) throw new AiError("ALREADY_DECIDED")
  })
}

export async function dismissSuggestion(db: Database, staff: Staff, suggestionId: string) {
  await requireOpenSuggestion(db, staff, suggestionId)
  const dismissed = await db
    .update(deadlineSuggestion)
    .set({ status: "dismissed", decidedBy: staff.name, decidedAt: new Date() })
    .where(isOpenSuggestion(suggestionId))
    .returning({ id: deadlineSuggestion.id })
  if (!dismissed.length) throw new AiError("ALREADY_DECIDED")
}

/** Writes or revises a text. Nothing is saved: that is up to the user. */
export async function draftText(
  context: AiContext,
  staff: Staff,
  { instruction, content, clientId, caseId, includeFacts, documentId }: DraftInput
) {
  const { db } = context
  const { assistant } = await requireSettings(context, staff)
  const [[owner], [foundCase], source] = await Promise.all([
    db
      .select()
      .from(client)
      .where(and(eq(client.id, clientId), eq(client.organizationId, staff.organizationId))),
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
    documentId ? readDocument(db, staff, documentId) : null,
  ])
  if ((clientId && !owner) || (caseId && !foundCase)) throw new AiError("INVALID_REFERENCE")
  // Never mix up clients: a letter about one must not quote from another's record.
  if (source?.document.clientId && source.document.clientId !== clientId) {
    throw new AiError("INVALID_REFERENCE")
  }
  await countRequest(db, staff)
  if (owner) await logAction(db, staff, owner, "ai-draft")
  const draft = await writeDraft(assistant, {
    instruction,
    content,
    facts:
      includeFacts && foundCase
        ? `Bezeichnung: ${foundCase.title}\nRechtsgebiet: ${legalAreaLabels[foundCase.area]}\nSachverhalt: ${foundCase.description || "nicht erfasst"}`
        : "",
    source: source?.version.text.slice(0, MAX_AI_TEXT_LENGTH) ?? "",
  })
  // Names and addresses are filled in here instead of being sent along.
  return fillText(db, staff, { content: draft, clientId, caseId })
}
