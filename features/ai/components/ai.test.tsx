import "@/tests/setup"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { AiSettings, Analysis, Suggestion } from "@/features/ai/types/ai"
import type { DocumentDetail } from "@/features/documents/types/document"
import { NewTask } from "@/features/tasks/components/new-task"
import { renderWithProviders } from "@/tests/render"
import { AiSettingsPanel } from "./ai-settings-panel"
import { AnalysisPanel } from "./analysis-panel"
import { DraftPanel } from "./draft-panel"
import { SuggestionsPanel } from "./suggestions-panel"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

/** Answers each path; an answer that is missing fails like a broken server. */
function serve(answers: Record<string, unknown>) {
  const calls: Array<{ method: string; path: string; body: unknown }> = []
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    const path = new URL(String(input)).pathname.replace("/api/", "")
    const method = init?.method ?? "GET"
    if (method !== "GET") {
      calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    }
    return path in answers
      ? Response.json(answers[path])
      : Response.json({ code: "FAILED" }, { status: 500 })
  }) as typeof fetch)
  return calls
}

const settings: AiSettings = {
  isConfigured: true,
  isActive: true,
  enabled: true,
  autoAnalyze: false,
  autoCategory: false,
  confirmedBy: "Julia Meyer",
  confirmedAt: Date.UTC(2026, 11, 1),
  canManage: true,
  requestsToday: 3,
}
const suggestion: Suggestion = {
  id: "s1",
  documentId: "d1",
  documentTitle: "Scan",
  documentVersion: 1,
  clientId: "",
  clientName: "Anna Schmidt",
  caseId: "",
  kind: "deadline",
  title: "Verteidigung anzeigen",
  deadlineType: "court",
  legalBasis: "§ 276 Abs. 1 ZPO",
  dueOn: "",
  dueTime: "",
  eventOn: "",
  amount: 2,
  unit: "weeks",
  quote: "binnen zwei Wochen nach Zustellung",
  isQuoteFound: false,
  status: "open",
  taskId: null,
  decidedBy: "",
}
const analysis: Analysis = {
  version: 1,
  title: "Verfügung",
  category: "court",
  summary: "Das Gericht setzt Fristen.",
  keyPoints: ["1 O 1/26"],
  isPartial: true,
  model: "test-model",
  createdBy: "Julia Meyer",
  createdAt: Date.UTC(2026, 11, 14),
}
/** Only what the panel reads. */
const document = {
  id: "d1",
  title: "Scan",
  category: "other",
  clientId: "c1",
  caseId: "",
  currentVersion: 1,
  versions: [{ number: 1, textStatus: "done" }],
} as DocumentDetail

describe("AnalysisPanel", () => {
  test("shows the result as a suggestion and takes over the category", async () => {
    const calls = serve({
      "ai/settings": settings,
      "ai/documents/d1": { analysis, suggestions: [suggestion] },
      "documents/d1": { ok: true },
    })
    const view = renderWithProviders(<AnalysisPanel document={document} />)
    expect(await view.findByText("Das Gericht setzt Fristen.")).toBeInTheDocument()
    expect(view.getByText(/Ausgewertet wurde nur der Anfang/)).toBeInTheDocument()
    expect(view.getByText("Ungeprüft")).toBeInTheDocument()
    expect(view.getByText(/2 Wochen, Beginn unbekannt/)).toBeInTheDocument()
    expect(view.getByText(/steht so nicht im Text/)).toBeInTheDocument()
    expect(
      view.getByRole("link", { name: "„Verteidigung anzeigen“ prüfen und eintragen" })
    ).toHaveAttribute("href", "/tasks/new?suggestion=s1")
    await userEvent.click(
      view.getByRole("button", { name: "Art „Gericht und Behörde“ übernehmen" })
    )
    await waitFor(() =>
      expect(calls).toEqual([
        {
          method: "PATCH",
          path: "documents/d1",
          body: { title: "Scan", category: "court", clientId: "c1", caseId: "" },
        },
      ])
    )
  })

  test("gives no all-clear when nothing was found", async () => {
    serve({ "ai/settings": settings, "ai/documents/d1": { analysis, suggestions: [] } })
    const view = renderWithProviders(<AnalysisPanel document={document} />)
    expect(await view.findByText(/Das ist keine Entwarnung/)).toBeInTheDocument()
  })

  test("starts an evaluation and explains why it failed", async () => {
    const calls = serve({
      "ai/settings": settings,
      "ai/documents/d1": { analysis: null, suggestions: [] },
    })
    const view = renderWithProviders(<AnalysisPanel document={document} />)
    expect(await view.findByText("Noch nicht ausgewertet.")).toBeInTheDocument()
    await userEvent.click(view.getByRole("button", { name: "Auswerten" }))
    expect(await view.findByRole("alert")).toBeInTheDocument()
    expect(calls[0].path).toBe("ai/documents/d1/analyze")
  })

  test("points owners to the settings and leaves others alone", async () => {
    const off = { ...settings, isActive: false, enabled: false }
    serve({ "ai/settings": off, "ai/documents/d1": { analysis: null, suggestions: [] } })
    const view = renderWithProviders(<AnalysisPanel document={document} />)
    expect(await view.findByRole("link", { name: "Einstellungen öffnen" })).toHaveAttribute(
      "href",
      "/automation"
    )
    cleanup()
    fetchSpy!.mockRestore()
    serve({
      "ai/settings": { ...off, canManage: false },
      "ai/documents/d1": { analysis: null, suggestions: [] },
    })
    const other = renderWithProviders(<AnalysisPanel document={document} />)
    await waitFor(() => expect(fetchSpy!.mock.calls.length).toBe(2))
    await waitFor(() => expect(other.queryByRole("region")).not.toBeInTheDocument())
  })
})

describe("SuggestionsPanel", () => {
  test("lists what is open, says when it is cut off, and dismisses", async () => {
    const calls = serve({
      "ai/suggestions": { suggestions: [suggestion], total: 60 },
      "ai/suggestions/s1/dismiss": { ok: true },
    })
    const view = renderWithProviders(<SuggestionsPanel />)
    expect(await view.findByRole("link", { name: "Scan" })).toHaveAttribute("href", "/documents/d1")
    expect(view.getByText(/die ältesten 1 von 60/)).toBeInTheDocument()
    await userEvent.click(view.getByRole("button", { name: /verwerfen$/ }))
    await waitFor(() => expect(calls[0]?.path).toBe("ai/suggestions/s1/dismiss"))
  })

  test("never hides that loading failed", async () => {
    serve({})
    const view = renderWithProviders(<SuggestionsPanel />)
    expect(await view.findByRole("alert")).toBeInTheDocument()
  })
})

test("a suggestion is only entered after its missing start was added", async () => {
  const calls = serve({
    "clients/colleagues": [{ userId: "u1", name: "Julia Meyer" }],
    "ai/suggestions/s1/accept": { id: "t1" },
  })
  const view = renderWithProviders(
    <NewTask
      clientName=""
      suggestion={suggestion}
      defaults={{
        kind: "deadline",
        title: suggestion.title,
        clientId: "",
        caseId: "",
        dueOn: "",
        assigneeUserId: "u1",
      }}
    />
  )
  expect(view.getByText(/Vorschlag der KI/)).toBeInTheDocument()
  expect(view.getByLabelText("Dauer")).toHaveValue(2)
  await userEvent.click(view.getByRole("button", { name: "Eintrag anlegen" }))
  expect(await view.findAllByText("Bitte geben Sie ein gültiges Datum ein.")).not.toHaveLength(0)
  expect(calls).toEqual([])
  await userEvent.type(view.getByLabelText("Zustellung oder Ereignis am"), "2026-12-03")
  await userEvent.click(view.getByRole("button", { name: "Frist berechnen" }))
  expect(view.getByLabelText("Fristende")).toHaveValue("2026-12-17")
  await userEvent.click(view.getByRole("button", { name: "Eintrag anlegen" }))
  await waitFor(() => expect(view.router.push).toHaveBeenCalledWith("/tasks/t1"))
  expect(calls[0]).toMatchObject({ path: "ai/suggestions/s1/accept", body: { dueOn: "2026-12-17" } })
})

describe("DraftPanel", () => {
  const props = { content: "Alter Text", clientId: "c1", caseId: "" }

  test("replaces the text and takes it back", async () => {
    const calls = serve({ "ai/settings": settings, "ai/draft": { content: "Neuer Text" } })
    const drafts: string[] = []
    const view = renderWithProviders(
      <DraftPanel {...props} source={{ id: "d1", title: "Scan" }} onDraft={(text) => drafts.push(text)} />
    )
    const button = await view.findByRole("button", { name: "Text überarbeiten" })
    expect(button).toBeDisabled()
    expect(view.queryByLabelText(/Sachverhalt/)).not.toBeInTheDocument()
    await userEvent.type(view.getByLabelText("Was soll geändert werden?"), "Kürzer")
    await userEvent.click(button)
    await userEvent.click(await view.findByRole("button", { name: "Vorherigen Text zurückholen" }))
    expect(drafts).toEqual(["Neuer Text", "Alter Text"])
    expect(calls[0].body).toEqual({
      instruction: "Kürzer",
      content: "Alter Text",
      clientId: "c1",
      caseId: "",
      includeFacts: false,
      documentId: "d1",
    })
  })

  test("isn't there while AI is off", async () => {
    serve({ "ai/settings": { ...settings, isActive: false } })
    const view = renderWithProviders(<DraftPanel {...props} onDraft={() => {}} />)
    await waitFor(() => expect(fetchSpy).toHaveBeenCalled())
    expect(view.queryByRole("region")).not.toBeInTheDocument()
  })
})

test("AI is only switched on with the confirmation", async () => {
  const calls = serve({
    "ai/settings": { ...settings, enabled: false, isActive: false, confirmedAt: null },
  })
  const view = renderWithProviders(<AiSettingsPanel />)
  await userEvent.click(await view.findByLabelText("KI für die Kanzlei einschalten"))
  const save = view.getByRole("button", { name: "Einstellungen speichern" })
  await userEvent.click(save)
  expect(await view.findByText("Bitte bestätigen Sie die Voraussetzungen.")).toBeInTheDocument()
  expect(calls).toEqual([])
  await userEvent.click(view.getByLabelText("Die Voraussetzungen sind erfüllt"))
  await userEvent.click(save)
  await waitFor(() =>
    expect(calls[0]?.body).toEqual({
      enabled: true,
      confirmed: true,
      autoAnalyze: false,
      autoCategory: false,
    })
  )
})
