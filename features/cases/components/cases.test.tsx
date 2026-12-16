import "@/tests/setup"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { CaseDetail, CaseItem } from "@/features/cases/types/case"
import { getToday } from "@/features/clients/lib/retention"
import { NewTask } from "@/features/tasks/components/new-task"
import { renderWithProviders } from "@/tests/render"
import { CaseList } from "./case-list"
import { CasePortal } from "./case-portal"
import { CaseView } from "./case-view"
import { NewCase } from "./new-case"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

const item = (more: Partial<CaseItem> = {}): CaseItem => ({
  id: "k1",
  reference: "12/26",
  title: "Schmidt ./. Nordbau",
  area: "labor",
  status: "open",
  clientId: "c1",
  clientName: "Anna Schmidt",
  responsible: "Julia Meyer",
  opponents: ["Nordbau GmbH"],
  nextTask: { id: "t1", kind: "follow-up", title: "Akte prüfen", dueOn: "2026-12-20" },
  updatedAt: Date.UTC(2026, 11, 14),
  ...more,
})
const detail = (more: Partial<CaseDetail> = {}): CaseDetail => ({
  id: "k1",
  reference: "12/26",
  status: "open",
  closedOn: null,
  clientId: "c1",
  clientName: "Anna Schmidt",
  conflictStatus: "clear",
  responsible: "Julia Meyer",
  portal: { visible: false, note: "", noteAt: null },
  data: {
    title: "Schmidt ./. Nordbau",
    area: "labor",
    description: "",
    responsibleUserId: "",
    openedOn: "2026-12-01",
  },
  parties: [
    {
      id: "p1",
      role: "court",
      name: "Arbeitsgericht Berlin",
      reference: "4 Ca 17/26",
      email: "",
      phone: "",
      address: "",
      notes: "",
    },
  ],
  notes: [],
  log: [
    {
      id: "l1",
      action: "created",
      userName: "Julia Meyer",
      detail: "Aktenzeichen 12/26",
      createdAt: Date.UTC(2026, 11, 1),
    },
  ],
  ...more,
})
const list = (...cases: CaseItem[]) => ({ cases, total: cases.length })

type Call = { method: string; path: string; search: string; body?: unknown }

/** Answers requests by path; anything else is an empty success. */
function serve(answers: Record<string, unknown>) {
  const calls: Call[] = []
  const all: Record<string, unknown> = {
    "clients/colleagues": [{ userId: "u1", name: "Julia Meyer" }],
    tasks: { tasks: [], total: 0 },
    documents: { documents: [], total: 0, unread: [] },
    ...answers,
  }
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    const url = new URL(input instanceof Request ? input.url : String(input), "http://localhost")
    const path = url.pathname.replace(/\/$/, "").replace("/api/", "")
    const method = init?.method ?? "GET"
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined
    calls.push({ method, path, search: url.search, body })
    const answer = all[`${method} ${path}`] ?? (method === "GET" ? all[path] : undefined)
    return answer instanceof Response ? answer.clone() : Response.json(answer ?? { ok: true })
  }) as never)
  return calls
}

describe("list", () => {
  test("shows what comes next and filters", async () => {
    const calls = serve({ cases: list(item(), item({ id: "k2", title: "Mietsache", nextTask: null })) })
    const view = renderWithProviders(<CaseList />)
    expect(await view.findByRole("link", { name: "Schmidt ./. Nordbau" })).toHaveAttribute(
      "href",
      "/cases/k1"
    )
    expect(view.getByRole("link", { name: "Akte prüfen" })).toHaveAttribute("href", "/tasks/t1")
    expect(view.getByText("Keine Wiedervorlage eingetragen")).toBeInTheDocument()
    expect(view.getAllByText(/gegen Nordbau GmbH/)).toHaveLength(2)
    const user = userEvent.setup()
    await user.selectOptions(view.getByLabelText("Nach Status filtern"), "Ohne Wiedervorlage")
    await user.selectOptions(view.getByLabelText("Nach Sachgebiet filtern"), "Arbeitsrecht")
    await waitFor(() => expect(calls.at(-1)!.search).toContain("area=labor"))
    expect(calls.at(-1)!.search).toContain("filter=without-task")
  })

  test("reports errors and lists that are cut off", async () => {
    serve({ cases: Response.json({ code: "FORBIDDEN" }, { status: 403 }) })
    const failed = renderWithProviders(<CaseList />)
    expect(await failed.findByText("Dafür fehlt Ihnen die Berechtigung.")).toBeInTheDocument()
    expect(failed.queryByText("Noch keine Akten.")).not.toBeInTheDocument()
    cleanup()
    fetchSpy?.mockRestore()
    serve({ cases: { cases: [item()], total: 140 } })
    expect(
      await renderWithProviders(<CaseList />).findByText(/^1 von 140 Akten/)
    ).toBeInTheDocument()
  })
})

describe("new case", () => {
  test("needs a client and a title", async () => {
    const calls = serve({ clients: { clients: [], total: 0 } })
    const view = renderWithProviders(<NewCase clientId="" clientName="" currentUserId="u1" />)
    await userEvent.setup().click(view.getByRole("button", { name: "Akte anlegen" }))
    expect(await view.findByText("Bitte wählen Sie einen Mandanten aus.")).toBeInTheDocument()
    expect(view.getByText("Bitte geben Sie eine Bezeichnung ein.")).toBeInTheDocument()
    expect(calls.some(({ method }) => method === "POST")).toBe(false)
  })

  test("is saved with one opponent per line", async () => {
    const calls = serve({ "POST cases": { id: "k7" } })
    const view = renderWithProviders(
      <NewCase clientId="c1" clientName="Anna Schmidt" currentUserId="u1" />
    )
    const user = userEvent.setup()
    await user.type(view.getByLabelText("Bezeichnung"), "Kündigung")
    await user.selectOptions(view.getByLabelText("Sachgebiet"), "Arbeitsrecht")
    await user.type(view.getByLabelText(/^Gegenseite/), "Nordbau GmbH{enter}{enter}Max Bauer")
    await user.click(view.getByRole("button", { name: "Akte anlegen" }))
    await waitFor(() => expect(view.router.push).toHaveBeenCalledWith("/cases/k7"))
    expect(calls.find(({ method }) => method === "POST")?.body).toEqual({
      clientId: "c1",
      title: "Kündigung",
      area: "labor",
      description: "",
      responsibleUserId: "u1",
      openedOn: getToday(),
      opponents: ["Nordbau GmbH", "Max Bauer"],
    })
  })
})

describe("case", () => {
  test("warns when nothing is planned, but not when loading failed", async () => {
    serve({ "cases/k1": detail() })
    const view = renderWithProviders(<CaseView caseId="k1" tab="overview" />)
    expect(await view.findByRole("link", { name: "Wiedervorlage anlegen" })).toHaveAttribute(
      "href",
      "/tasks/new?case=k1&kind=follow-up"
    )
    cleanup()
    fetchSpy?.mockRestore()
    serve({
      "cases/k1": detail(),
      tasks: Response.json({ code: "FAILED" }, { status: 500 }),
    })
    const failed = renderWithProviders(<CaseView caseId="k1" tab="overview" />)
    expect(await failed.findByRole("alert")).toBeInTheDocument()
    expect(failed.queryByText(/nichts eingetragen/)).not.toBeInTheDocument()
  })

  test("closes with a note and shows why it can't", async () => {
    const calls = serve({
      "cases/k1": detail(),
      "POST cases/k1/status": Response.json({ code: "OPEN_TASKS" }, { status: 409 }),
    })
    const view = renderWithProviders(<CaseView caseId="k1" tab="history" />)
    expect(await view.findByText("Aktenzeichen 12/26")).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(view.getByRole("button", { name: "Akte abschließen" }))
    const dialog = within(within(document.body).getByRole("dialog"))
    await user.type(dialog.getByLabelText(/^Vermerk/), "Vergleich")
    await user.click(dialog.getByRole("button", { name: "Akte abschließen" }))
    expect(await dialog.findByText(/sind noch Fristen, Termine oder Aufgaben offen/)).toBeInTheDocument()
    expect(calls.find(({ method }) => method === "POST")?.body).toEqual({
      status: "closed",
      note: "Vergleich",
    })
  })

  test("takes nothing new once closed", async () => {
    serve({ "cases/k1": detail({ status: "closed", closedOn: "2026-12-14" }) })
    const view = renderWithProviders(<CaseView caseId="k1" tab="tasks" />)
    expect(await view.findByText("Abgeschlossen am 14.12.2026")).toBeInTheDocument()
    expect(view.queryByRole("link", { name: "Eintrag anlegen" })).not.toBeInTheDocument()
    expect(view.getByRole("button", { name: "Akte fortführen" })).toBeInTheDocument()
  })

  test("adds parties and points to an open conflict check", async () => {
    const calls = serve({ "cases/k1": detail({ conflictStatus: "review" }) })
    const view = renderWithProviders(<CaseView caseId="k1" tab="parties" />)
    expect(await view.findByText("Az. 4 Ca 17/26")).toBeInTheDocument()
    expect(view.getByRole("link", { name: "Konfliktprüfung ansehen" })).toHaveAttribute(
      "href",
      "/clients/c1?tab=conflicts"
    )
    const user = userEvent.setup()
    await user.click(view.getByRole("button", { name: "Beteiligte hinzufügen" }))
    const dialog = within(within(document.body).getByRole("dialog"))
    await user.selectOptions(dialog.getByLabelText("Rolle"), "Vertretung der Gegenseite")
    await user.type(dialog.getByLabelText("Name"), "Kanzlei Ost")
    await user.click(dialog.getByRole("button", { name: "Speichern" }))
    await waitFor(() =>
      expect(calls.find(({ method }) => method === "POST")).toMatchObject({
        path: "cases/k1/parties",
        body: { role: "opposing-counsel", name: "Kanzlei Ost" },
      })
    )
  })

  test("keeps notes", async () => {
    const calls = serve({ "cases/k1": detail() })
    const view = renderWithProviders(<CaseView caseId="k1" tab="notes" />)
    const user = userEvent.setup()
    const field = await view.findByLabelText(/^Neue Notiz/)
    await user.type(field, "Mandantin angerufen")
    await user.click(view.getByRole("button", { name: "Notiz speichern" }))
    await waitFor(() => expect(field).toHaveValue(""))
    expect(calls.find(({ method }) => method === "POST")).toMatchObject({
      path: "cases/k1/notes",
      body: { content: "Mandantin angerufen" },
    })
  })

  test("takes in documents that exist already", async () => {
    const document_ = { id: "d1", title: "Arbeitsvertrag", category: "contract", clientId: "c1" }
    const calls = serve({
      "cases/k1": detail(),
      documents: { documents: [{ ...document_, fileType: "text/plain", size: 1 }], total: 1, unread: [] },
    })
    const view = renderWithProviders(<CaseView caseId="k1" tab="documents" />)
    const user = userEvent.setup()
    await user.click(await view.findByRole("button", { name: "Vorhandenes hinzufügen" }))
    const dialog = within(within(document.body).getByRole("dialog"))
    await user.click(await dialog.findByRole("button", { name: "Arbeitsvertrag in die Akte legen" }))
    await waitFor(() =>
      expect(calls.find(({ method }) => method === "PUT")).toMatchObject({
        path: "documents/d1/case",
        body: { caseId: "k1" },
      })
    )
    expect(calls.some(({ search }) => search.includes("availableFor=k1"))).toBe(true)
  })
})

test("a task loses its case when its client is removed", async () => {
  const calls = serve({ cases: list(item()), "POST tasks": { id: "t9" } })
  const view = renderWithProviders(
    <NewTask
      defaults={{ kind: "follow-up", clientId: "c1", caseId: "k1", dueOn: getToday(), assigneeUserId: "" }}
      clientName="Anna Schmidt"
    />
  )
  const user = userEvent.setup()
  expect(await view.findByRole("option", { name: "12/26 Schmidt ./. Nordbau" })).toBeInTheDocument()
  expect(view.getByLabelText("Akte (optional)")).toHaveValue("k1")
  await user.click(view.getByRole("button", { name: "Mandant Anna Schmidt entfernen" }))
  expect(view.queryByLabelText("Akte (optional)")).not.toBeInTheDocument()
  await user.type(view.getByLabelText("Bezeichnung"), "Prüfen")
  await user.click(view.getByRole("button", { name: "Eintrag anlegen" }))
  await waitFor(() => expect(view.router.push).toHaveBeenCalledWith("/tasks/t9"))
  expect(calls.find(({ method }) => method === "POST")?.body).toMatchObject({
    clientId: "",
    caseId: "",
  })
})

describe("status for the client", () => {
  test("shows the note only together with the release", async () => {
    const calls = serve({})
    const actor = userEvent.setup()
    const view = renderWithProviders(<CasePortal item={detail()} />)
    expect(view.getByText("Nicht im Portal")).toBeInTheDocument()
    expect(view.queryByLabelText("Was der Mandant wissen soll")).not.toBeInTheDocument()
    await actor.click(view.getByLabelText("Im Mandantenportal zeigen"))
    await actor.type(view.getByLabelText("Was der Mandant wissen soll"), "Klage eingereicht")
    await actor.click(view.getByLabelText("Mandant per E-Mail benachrichtigen"))
    await actor.click(view.getByRole("button", { name: "Stand speichern" }))
    expect(await view.findByText("Der Stand ist gespeichert.")).toBeInTheDocument()
    expect(calls.find(({ method }) => method === "PUT")).toMatchObject({
      path: "cases/k1/portal",
      body: { visible: true, note: "Klage eingereicht", notify: true },
    })
    expect(view.getByLabelText("Mandant per E-Mail benachrichtigen")).not.toBeChecked()
  })
})
