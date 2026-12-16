import "@/tests/setup"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { DocumentDetail, DocumentItem, Template } from "@/features/documents/types/document"
import { renderWithProviders } from "@/tests/render"
import { DocumentView } from "./document-view"
import { Documents } from "./documents"
import { NewDocument } from "./new-document"
import { EditTemplate, NewTemplate } from "./template-form"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

const file = {
  fileName: "Notiz.txt",
  fileType: "text/plain",
  size: 2048,
  textStatus: "done",
} as const
const item = (more: Partial<DocumentItem> = {}): DocumentItem => ({
  id: "d1",
  title: "Mietvertrag",
  category: "contract",
  clientId: "c1",
  clientName: "Anna Schmidt",
  caseId: "",
  caseReference: null,
  currentVersion: 2,
  sharedVersion: null,
  fromClient: false,
  isNew: false,
  updatedAt: Date.UTC(2026, 11, 14),
  updatedBy: "Julia Meyer",
  snippet: null,
  ...file,
  ...more,
})
const version = { ...file, note: "", createdBy: "Julia Meyer", createdAt: Date.UTC(2026, 11, 14) }
const detail = (more: Partial<DocumentDetail> = {}): DocumentDetail => ({
  id: "d1",
  title: "Mietvertrag",
  category: "contract",
  clientId: "c1",
  clientName: "Anna Schmidt",
  caseId: "",
  caseReference: null,
  currentVersion: 2,
  sharedVersion: 1,
  fromClient: false,
  sharedAt: Date.UTC(2026, 11, 14),
  sharedBy: "Julia Meyer",
  canDelete: true,
  versions: [
    { ...version, number: 2, note: "Frist ergänzt" },
    { ...version, number: 1 },
  ],
  source: null,
  ...more,
})
const template: Template = {
  id: "v1",
  title: "Vollmacht",
  category: "authority",
  content: "Für {{mandant.name}} in {{mandant.ort}}",
  updatedBy: "Julia Meyer",
  updatedAt: Date.UTC(2026, 11, 14),
}

type Call = { method: string; path: string; search: string; body?: unknown }

/** Answers requests by path; anything else is an empty success. */
function serve(answers: Record<string, unknown>) {
  const calls: Call[] = []
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    const url = new URL(input instanceof Request ? input.url : String(input), "http://localhost")
    const path = url.pathname.replace(/\/$/, "").replace("/api/", "")
    const method = init?.method ?? "GET"
    if (path === "versions") return Response.json({ versions: [], hasMore: false })
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body
    calls.push({ method, path, search: url.search, body })
    const answer = answers[`${method} ${path}`] ?? (method === "GET" ? answers[path] : undefined)
    if (typeof answer === "string" || path.endsWith("/file")) {
      return new Response(String(answer ?? "Inhalt"), { headers: { "content-type": "application/octet-stream" } })
    }
    return answer instanceof Response ? answer.clone() : Response.json(answer ?? { ok: true })
  }) as never)
  return calls
}
const list = (...documents: DocumentItem[]) => ({
  documents,
  total: documents.length,
  unread: [],
})

describe("list", () => {
  test("searches and marks what was found", async () => {
    const calls = serve({
      documents: list(item({ snippet: "Kündigung des Mietvertrages", sharedVersion: 1 })),
    })
    const view = renderWithProviders(<Documents view="documents" />)
    expect(await view.findByRole("link", { name: "Mietvertrag" })).toHaveAttribute(
      "href",
      "/documents/d1"
    )
    expect(view.getByText("Freigegeben")).toBeInTheDocument()
    const user = userEvent.setup()
    await user.type(view.getByLabelText("Dokumente durchsuchen"), "kündig")
    await waitFor(() =>
      expect(decodeURIComponent(calls.at(-1)!.search)).toContain("search=kündig")
    )
    expect((await view.findByText("Kündig")).tagName).toBe("MARK")
  })

  test("says that unread documents are missing and reads them", async () => {
    const calls = serve({
      documents: { ...list(item()), unread: [{ id: "d1", version: 2, fileType: "text/plain" }] },
      "documents/d1/versions/2/file": "Grüße",
    })
    const view = renderWithProviders(<Documents view="documents" />)
    expect(await view.findByText(/Ein Dokument ist noch nicht durchsuchbar/)).toBeInTheDocument()
    await userEvent.setup().click(view.getByRole("button", { name: "Text jetzt lesen" }))
    await waitFor(() =>
      expect(calls.find(({ method }) => method === "PUT")).toMatchObject({
        path: "documents/d1/versions/2/text",
        body: { text: "Grüße" },
      })
    )
  })

  test("offers the uploader with the client and kind of document", async () => {
    serve({ documents: list() })
    const view = renderWithProviders(<Documents view="documents" />)
    await userEvent.setup().click(view.getByRole("button", { name: "Hochladen" }))
    const dialog = within(within(document.body).getByRole("dialog"))
    expect(dialog.getByLabelText("Art")).toHaveValue("other")
    expect(dialog.getByLabelText("Mandant (optional)")).toBeInTheDocument()
    expect(await dialog.findByRole("button", { name: "auswählen" })).toBeInTheDocument()
  })
})

describe("document", () => {
  const clientAnswer = { clients: [], portalAccess: [] }

  test("shows the current version and older ones on request", async () => {
    serve({
      "documents/d1": detail(),
      "documents/d1/versions/2/file": "Neuer Text",
      "documents/d1/versions/1/file": "Alter Text",
      "clients/c1": clientAnswer,
    })
    const view = renderWithProviders(<DocumentView documentId="d1" />)
    expect(await view.findByText("Neuer Text")).toBeInTheDocument()
    expect(view.getByText("Frist ergänzt")).toBeInTheDocument()
    await userEvent.setup().click(view.getByRole("button", { name: "Version 1 ansehen" }))
    expect(await view.findByText("Alter Text")).toBeInTheDocument()
  })

  test("shares the current version and stops sharing", async () => {
    const calls = serve({ "documents/d1": detail(), "clients/c1": clientAnswer })
    const view = renderWithProviders(<DocumentView documentId="d1" />)
    const user = userEvent.setup()
    expect(await view.findByText(/aktuelle Version ist noch nicht freigegeben/)).toBeInTheDocument()
    expect(await view.findByRole("link", { name: "Jetzt einladen" })).toBeInTheDocument()
    await user.click(view.getByRole("button", { name: "Version 2 freigeben" }))
    await waitFor(() =>
      expect(calls.find(({ path }) => path === "documents/d1/share")).toMatchObject({
        method: "POST",
        body: { version: 2, notify: true },
      })
    )
    await user.click(view.getByRole("button", { name: "Freigabe beenden" }))
    await waitFor(() => expect(calls.some(({ method }) => method === "DELETE")).toBe(true))
  })

  test("offers no sharing without a client and no deletion to members", async () => {
    serve({
      "documents/d1": detail({ clientId: "", clientName: null, sharedVersion: null, canDelete: false }),
    })
    const view = renderWithProviders(<DocumentView documentId="d1" />)
    expect(await view.findByText(/einem Mandanten zu, um es freizugeben/)).toBeInTheDocument()
    expect(view.queryByRole("button", { name: "Löschen" })).not.toBeInTheDocument()
  })

  test("continues a written text as a new version", async () => {
    const calls = serve({
      "documents/d1": detail({ source: { content: "Alt", format: "docx" } }),
      "clients/c1": clientAnswer,
    })
    const view = renderWithProviders(<DocumentView documentId="d1" />)
    const user = userEvent.setup()
    await user.type(await view.findByLabelText("Inhalt des Dokuments"), " und neu")
    await user.click(view.getByRole("button", { name: "Als neue Version speichern" }))
    await waitFor(() =>
      expect(calls.find(({ path }) => path === "documents/d1/versions/generate")?.body).toEqual({
        content: "Alt und neu",
        format: "docx",
        note: "",
      })
    )
  })
})

describe("templates", () => {
  test("fill a document, which needs every gap closed", async () => {
    const calls = serve({
      "document-templates": [template],
      "POST document-templates/fill": { content: "Für Anna Schmidt in {{mandant.ort}}" },
      "POST documents/generate": { id: "d7", version: 1, fileType: "application/pdf" },
    })
    const view = renderWithProviders(
      <NewDocument client={{ id: "c1", name: "Anna Schmidt" }} templateId="" />
    )
    const user = userEvent.setup()
    await user.selectOptions(await view.findByLabelText(/^Vorlage/), "Vollmacht")
    const content = view.getByLabelText("Inhalt des Dokuments")
    await waitFor(() => expect(content).toHaveValue("Für Anna Schmidt in {{mandant.ort}}"))
    expect(view.getByText("Bitte noch ersetzen: {{mandant.ort}}")).toBeInTheDocument()
    await user.click(view.getByRole("button", { name: "Dokument erstellen" }))
    expect(calls.some(({ path }) => path === "documents/generate")).toBe(false)

    await user.clear(content)
    await user.type(content, "Für Anna Schmidt in Berlin")
    await user.click(view.getByRole("button", { name: "Dokument erstellen" }))
    await waitFor(() => expect(view.router.push).toHaveBeenCalledWith("/documents/d7"))
    expect(calls.find(({ path }) => path === "documents/generate")?.body).toEqual({
      title: "Vollmacht",
      category: "authority",
      clientId: "c1",
      caseId: "",
      content: "Für Anna Schmidt in Berlin",
      format: "docx",
    })
  })

  test("are written with placeholders", async () => {
    const calls = serve({})
    const view = renderWithProviders(<NewTemplate />)
    const user = userEvent.setup()
    await user.type(view.getByLabelText("Bezeichnung"), "Anschreiben")
    await user.type(view.getByLabelText("Text"), "Hallo ")
    await user.click(view.getByRole("button", { name: "Name des Mandanten" }))
    expect(view.getByLabelText("Text")).toHaveValue("Hallo {{mandant.name}}")
    await user.click(view.getByRole("button", { name: "Vorlage speichern" }))
    await waitFor(() => expect(view.router.push).toHaveBeenCalledWith("/documents/templates"))
    expect(calls.find(({ method }) => method === "POST")?.body).toMatchObject({
      title: "Anschreiben",
      content: "Hallo {{mandant.name}}",
    })
  })

  test("that no longer exist are reported", async () => {
    serve({ "document-templates": [template] })
    const view = renderWithProviders(<EditTemplate templateId="gone" />)
    expect(await view.findByText("Diese Vorlage existiert nicht mehr.")).toBeInTheDocument()
  })
})
