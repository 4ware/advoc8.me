import "@/tests/setup"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ClientTab } from "@/features/clients/lib/tabs"
import {
  emptyClient,
  type ClientDetail,
  type ClientListItem,
  type ConflictMatch,
} from "@/features/clients/types/client"
import { renderWithProviders } from "@/tests/render"
import { ClientList } from "./client-list"
import { ClientView } from "./client-view"
import { NewClient } from "./new-client"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

const match: ConflictMatch = {
  searchedName: "Nordbau",
  searchedAs: "opponent",
  matchedName: "Nordbau GmbH",
  matchedAs: "client",
  clientId: "c9",
  clientName: "Nordbau GmbH",
  clientNumber: 9,
  exact: true,
  critical: true,
}

const client: ClientDetail = {
  id: "c1",
  number: 7,
  name: "Anna Schmidt",
  status: "prospect",
  conflictStatus: "clear",
  createdAt: Date.UTC(2026, 11, 1),
  endedOn: null,
  retainedUntil: null,
  deletable: true,
  canManage: true,
  data: { ...emptyClient, firstName: "Anna", lastName: "Schmidt", email: "anna@advoc8.test" },
  contacts: [
    { id: "k1", name: "Tom Schmidt", role: "relative", email: "", phone: "030 1", notes: "" },
  ],
  communications: [
    {
      id: "e1",
      channel: "phone",
      direction: "inbound",
      occurredAt: Date.UTC(2026, 11, 14, 9),
      subject: "2026-12-14",
      content: "Frist besprochen",
      contactName: "Tom Schmidt",
      authorName: "Julia Meyer",
      visibleToClient: true,
      readAt: null,
      canDelete: true,
    },
  ],
  opponents: [{ id: "o1", name: "Nordbau", note: "Mängel" }],
  conflictCheck: {
    id: "p1",
    status: "clear",
    matches: [],
    searchedNames: ["Anna Schmidt", "Nordbau"],
    checkedBy: "Julia Meyer",
    checkedAt: Date.UTC(2026, 11, 1),
    note: "",
    decidedBy: "",
    decidedAt: null,
  },
  portalAccess: [],
}

type Call = { method: string; path: string; body?: unknown }

/** Answers by path and records everything but reads. */
function serve(answers: Record<string, unknown>, error?: { code: string }) {
  const calls: Call[] = []
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    const method = init?.method ?? "GET"
    const { pathname } = new URL(String(input))
    const path = pathname.replace("/api/clients", "").replace(/\/$/, "")
    if (method !== "GET") {
      calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined })
      if (error) return Response.json(error, { status: 409 })
    }
    const key = `${method} ${path}`
    return Response.json(key in answers ? answers[key] : method === "GET" ? [] : { ok: true })
  }) as typeof fetch)
  return calls
}

async function renderClient(
  tab: ClientTab,
  changes: Partial<ClientDetail> = {},
  error?: { code: string }
) {
  const calls = serve({ "GET /c1": { ...client, ...changes } }, error)
  const view = renderWithProviders(<ClientView clientId="c1" tab={tab} />)
  await view.findByRole("heading", { level: 1 })
  return { ...view, calls, actor: userEvent.setup() }
}

const findDialog = async () => within(await within(document.body).findByRole("dialog"))

describe("ClientList", () => {
  const item: ClientListItem = {
    id: "c1",
    number: 7,
    name: "Anna Schmidt",
    type: "person",
    email: "anna@advoc8.test",
    phone: "",
    city: "Berlin",
    status: "active",
    conflictStatus: "review",
    responsible: "Julia Meyer",
    deletionDue: false,
  }

  test("shows clients and what needs attention", async () => {
    serve({ "GET ": { clients: [item], total: 120 } })
    const view = renderWithProviders(<ClientList />)
    expect(await view.findByRole("link", { name: "Anna Schmidt" })).toHaveAttribute("href", "/clients/c1")
    expect(view.getByText("Prüfung offen")).toBeInTheDocument()
    expect(view.getByText(/1 von 120 Mandanten/)).toBeInTheDocument()
  })

  test("searches on the server", async () => {
    serve({ "GET ": { clients: [], total: 0 } })
    const view = renderWithProviders(<ClientList />)
    expect(await view.findByText("Noch keine Mandanten.")).toBeInTheDocument()
    await userEvent.type(view.getByLabelText("Mandanten suchen"), "Koch")
    await waitFor(() =>
      expect(String(fetchSpy!.mock.lastCall![0])).toContain("search=Koch")
    )
    expect(await view.findByText("Keine passenden Mandanten gefunden.")).toBeInTheDocument()
  })

  test("checks names without saving them", async () => {
    const calls = serve({ "GET ": { clients: [], total: 0 }, "POST /conflicts/search": [match] })
    const actor = userEvent.setup()
    const view = renderWithProviders(<ClientList />)
    await actor.click(view.getByRole("button", { name: "Konflikt prüfen" }))
    const dialog = await findDialog()
    await actor.click(dialog.getByRole("button", { name: "Prüfen" }))
    expect(await dialog.findByText(/mindestens einen Namen/)).toBeInTheDocument()
    await actor.type(dialog.getByLabelText(/Gegenseite/), "Nordbau{Enter}{Enter}Südbau")
    await actor.click(dialog.getByRole("button", { name: "Prüfen" }))
    expect(await dialog.findByText("Möglicher Konflikt")).toBeInTheDocument()
    expect(calls).toEqual([
      { method: "POST", path: "/conflicts/search", body: { clientName: "", opponents: ["Nordbau", "Südbau"] } },
    ])
  })
})

describe("NewClient", () => {
  test("saves only after hits were seen", async () => {
    const calls = serve({ "POST /conflicts/search": [match], "POST ": { id: "c2" } })
    const actor = userEvent.setup()
    const view = renderWithProviders(<NewClient />)
    await actor.click(view.getByRole("button", { name: "Mandant anlegen" }))
    expect(await view.findByText("Bitte geben Sie den Nachnamen ein.")).toBeInTheDocument()

    await actor.type(view.getByLabelText("Nachname"), "Schmidt")
    await actor.type(view.getByLabelText(/Namen für die Konfliktprüfung/), "Nordbau")
    await actor.click(view.getByRole("button", { name: "Mandant anlegen" }))
    expect(await view.findByText("Möglicher Konflikt")).toBeInTheDocument()
    expect(calls.map(({ path }) => path)).toEqual(["/conflicts/search"])

    await actor.click(view.getByRole("button", { name: "Trotzdem als Anfrage anlegen" }))
    await waitFor(() => expect(view.router.push).toHaveBeenCalledWith("/clients/c2"))
    expect(calls[1]).toMatchObject({
      method: "POST",
      path: "",
      body: { type: "person", lastName: "Schmidt", opponents: ["Nordbau"] },
    })
  })

  test("asks companies for their name", async () => {
    serve({})
    const actor = userEvent.setup()
    const view = renderWithProviders(<NewClient />)
    await actor.selectOptions(view.getByLabelText("Art"), "Unternehmen")
    expect(view.queryByLabelText("Nachname")).not.toBeInTheDocument()
    await actor.click(view.getByRole("button", { name: "Mandant anlegen" }))
    expect(await view.findByText("Bitte geben Sie den Firmennamen ein.")).toBeInTheDocument()
  })
})

describe("ClientView", () => {
  test("says when a client is gone", async () => {
    serve({})
    fetchSpy!.mockImplementation((async () =>
      Response.json({ code: "NOT_FOUND" }, { status: 404 })) as unknown as typeof fetch)
    const view = renderWithProviders(<ClientView clientId="c1" tab="data" />)
    expect(
      await view.findByText(/existiert nicht mehr/, undefined, { timeout: 9000 })
    ).toBeInTheDocument()
  }, 10_000)

  test("edits the master data", async () => {
    const { getByLabelText, getByRole, findByText, calls, actor } = await renderClient("data")
    await actor.type(getByLabelText("Ort"), "Berlin")
    await actor.click(getByRole("button", { name: "Änderungen speichern" }))
    expect(await findByText("Die Stammdaten sind gespeichert.")).toBeInTheDocument()
    expect(calls).toMatchObject([{ method: "PATCH", path: "/c1", body: { city: "Berlin" } }])
    expect(calls[0].body).not.toHaveProperty("opponents")
  })

  test("explains why a mandate can't be accepted", async () => {
    const { getByRole, findByText, calls, actor } = await renderClient(
      "data",
      { conflictStatus: "review" },
      { code: "CONFLICT_OPEN" }
    )
    await actor.click(getByRole("button", { name: "Mandat annehmen" }))
    expect(await findByText(/zuerst die Konfliktprüfung/)).toBeInTheDocument()
    expect(calls).toEqual([{ method: "POST", path: "/c1/status", body: { status: "active" } }])
  })

  test("adds and deletes contacts", async () => {
    const { getByRole, calls, actor } = await renderClient("contacts")
    await actor.click(getByRole("button", { name: "Kontakt hinzufügen" }))
    let dialog = await findDialog()
    await actor.type(dialog.getByLabelText("Name"), "Eva Lang")
    await actor.selectOptions(dialog.getByLabelText("Rolle"), "Buchhaltung")
    await actor.click(dialog.getByRole("button", { name: "Speichern" }))
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).not.toBeInTheDocument())
    await actor.click(getByRole("button", { name: "Tom Schmidt löschen" }))
    dialog = await findDialog()
    await actor.click(dialog.getByRole("button", { name: "Löschen" }))
    await waitFor(() => expect(calls).toHaveLength(2))
    expect(calls).toMatchObject([
      { method: "POST", path: "/c1/contacts", body: { name: "Eva Lang", role: "accounting" } },
      { method: "DELETE", path: "/c1/contacts/k1" },
    ])
  })

  test("shows the history; a subject that looks like a date stays text", async () => {
    const { getByText, getByRole, calls, actor } = await renderClient("history")
    expect(getByText("2026-12-14")).toBeInTheDocument()
    expect(getByText(/14\.12\.2026, 10:00 · Julia Meyer · mit Tom Schmidt/)).toBeInTheDocument()

    await actor.click(getByRole("button", { name: "Eintrag hinzufügen" }))
    const dialog = await findDialog()
    // Nobody uses the portal yet, so it isn't offered.
    expect(dialog.queryByRole("option", { name: "Portalnachricht" })).not.toBeInTheDocument()
    expect(dialog.queryByRole("checkbox")).not.toBeInTheDocument()
    await actor.type(dialog.getByLabelText("Betreff"), "Rückruf")
    await actor.click(dialog.getByRole("button", { name: "Speichern" }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toMatchObject({
      path: "/c1/communications",
      body: { channel: "phone", subject: "Rückruf", visibleToClient: false },
    })
  })

  test("sends portal messages once the client has access", async () => {
    const { getByRole, calls, actor } = await renderClient("history", {
      portalAccess: [{ id: "a1", email: "anna@advoc8.test", expiresAt: 0, acceptedAt: 1, expired: false }],
    })
    await actor.click(getByRole("button", { name: "Eintrag hinzufügen" }))
    const dialog = await findDialog()
    await actor.type(dialog.getByLabelText("Betreff"), "Neuigkeiten")
    await actor.click(dialog.getByRole("button", { name: "Nachricht senden" }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0].body).toMatchObject({ channel: "portal", subject: "Neuigkeiten" })
  })

  test("asks for a reason when deciding on a conflict", async () => {
    const { getByRole, getByLabelText, findByText, calls, actor } = await renderClient("conflicts", {
      conflictStatus: "review",
      conflictCheck: { ...client.conflictCheck!, status: "review", matches: [match] },
    })
    expect(getByRole("link", { name: "Nordbau GmbH (Nr. 9)" })).toHaveAttribute("href", "/clients/c9")
    await actor.click(getByRole("button", { name: "Entscheidung speichern" }))
    expect(await findByText("Bitte begründen Sie die Entscheidung.")).toBeInTheDocument()
    await actor.type(getByLabelText("Begründung"), "Andere Firma")
    await actor.click(getByRole("button", { name: "Entscheidung speichern" }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toMatchObject({
      path: "/c1/conflict-decision",
      body: { result: "clear", note: "Andere Firma" },
    })
  })

  test("invites the client to the portal", async () => {
    const { getByRole, getByLabelText, findByText, calls, actor } = await renderClient("portal")
    expect(getByLabelText("E-Mail-Adresse")).toHaveValue("anna@advoc8.test")
    await actor.click(getByRole("button", { name: "Zum Portal einladen" }))
    expect(await findByText(/Einladung an anna@advoc8.test geschickt/)).toBeInTheDocument()
    expect(calls).toEqual([{ method: "POST", path: "/c1/portal", body: { email: "anna@advoc8.test" } }])
  })

  test("deletes only after asking", async () => {
    const { getByRole, router, calls, actor } = await renderClient("privacy")
    await actor.click(getByRole("button", { name: "Mandant löschen" }))
    const dialog = await findDialog()
    expect(calls).toHaveLength(0)
    await actor.click(dialog.getByRole("button", { name: "Endgültig löschen" }))
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/clients"))
    expect(calls).toEqual([{ method: "DELETE", path: "/c1", body: undefined }])
  })

  test("offers deletion neither too early nor to everyone", async () => {
    const view = await renderClient("privacy", {
      status: "ended",
      endedOn: "2026-03-01",
      retainedUntil: "2032-12-31",
      deletable: false,
    })
    expect(view.getByText("Bis 31.12.2032")).toBeInTheDocument()
    expect(view.getByRole("button", { name: "Mandant löschen" })).toBeDisabled()
    cleanup()
    fetchSpy!.mockRestore()
    const other = await renderClient("privacy", { canManage: false })
    expect(other.queryByRole("button", { name: "Mandant löschen" })).not.toBeInTheDocument()
  })
})

describe("messages from the portal", () => {
  const message = {
    ...client.communications[0],
    id: "e7",
    channel: "portal" as const,
    direction: "inbound" as const,
    subject: "Frage",
    canDelete: false,
  }
  const access = { id: "a1", email: "anna@advoc8.test", expiresAt: 0, acceptedAt: 1, expired: false }

  test("are new until read or answered", async () => {
    const { calls, actor, ...view } = await renderClient("history", {
      communications: [message],
      portalAccess: [access],
    })
    expect(view.getByText("Neu")).toBeInTheDocument()
    await actor.click(view.getByRole("button", { name: "„Frage“ als gelesen markieren" }))
    await actor.click(view.getByRole("button", { name: "Auf „Frage“ antworten" }))
    const dialog = await findDialog()
    expect(dialog.getByLabelText("Betreff")).toHaveValue("AW: Frage")
    expect(dialog.queryByLabelText("Art")).not.toBeInTheDocument()
    await actor.click(dialog.getByRole("button", { name: "Nachricht senden" }))
    await waitFor(() => expect(calls).toHaveLength(3))
    expect(calls).toMatchObject([
      { path: "/c1/communications/e7/read" },
      { path: "/c1/communications", body: { channel: "portal", subject: "AW: Frage" } },
      { path: "/c1/communications/e7/read" },
    ])
  })

  test("say whether the client has read them", async () => {
    const sent = { ...message, direction: "outbound" as const }
    const view = await renderClient("history", { communications: [sent], portalAccess: [access] })
    expect(view.getByText(/vom Mandanten noch nicht gelesen/)).toBeInTheDocument()
    expect(view.queryByRole("button", { name: /antworten/ })).not.toBeInTheDocument()
  })
})
