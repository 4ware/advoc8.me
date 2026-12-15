import "@/tests/setup"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { PortalClient } from "@/features/portal/types/portal"
import { renderWithProviders } from "@/tests/render"
import { Portal } from "./portal"
import { PortalInvitation } from "./portal-invitation"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

function serve(portal: PortalClient[]) {
  const calls: Array<{ path: string; body: unknown }> = []
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    if ((init?.method ?? "GET") === "GET") return Response.json(portal)
    calls.push({ path: new URL(String(input)).pathname, body: JSON.parse(String(init!.body)) })
    return Response.json({ ok: true })
  }) as typeof fetch)
  return calls
}

const portalClient: PortalClient = {
  clientId: "c1",
  organizationName: "Kanzlei Westend",
  number: 7,
  name: "Anna Schmidt",
  responsible: "Julia Meyer",
  email: "anna@advoc8.test",
  phone: "",
  address: "Berlin",
  documents: [],
  communications: [
    {
      id: "e1",
      channel: "portal",
      direction: "outbound",
      occurredAt: Date.UTC(2026, 11, 14, 9),
      subject: "Neuigkeiten",
      content: "Der Termin steht.",
      authorName: "Julia Meyer",
    },
  ],
}

describe("Portal", () => {
  test("shows messages and sends an answer", async () => {
    const calls = serve([portalClient])
    const actor = userEvent.setup()
    const view = renderWithProviders(<Portal />)
    expect(await view.findByText("Der Termin steht.")).toBeInTheDocument()
    expect(view.getByText(/Zuständig: Julia Meyer/)).toBeInTheDocument()

    await actor.click(view.getByRole("button", { name: "Nachricht senden" }))
    expect(await view.findByText("Bitte geben Sie eine Nachricht ein.")).toBeInTheDocument()
    await actor.type(view.getByLabelText("Betreff"), "Danke")
    await actor.type(view.getByLabelText("Nachricht"), "Ich komme.")
    await actor.click(view.getByRole("button", { name: "Nachricht senden" }))
    expect(await view.findByText("Ihre Nachricht ist bei der Kanzlei.")).toBeInTheDocument()
    expect(calls).toEqual([
      { path: "/api/portal/c1/messages", body: { subject: "Danke", content: "Ich komme." } },
    ])
    expect(view.getByLabelText("Betreff")).toHaveValue("")
  })

  test("offers shared documents for download", async () => {
    serve([
      {
        ...portalClient,
        documents: [
          {
            id: "d1",
            title: "Vollmacht",
            fileName: "Vollmacht.pdf",
            fileType: "application/pdf",
            size: 2048,
            sharedAt: Date.UTC(2026, 11, 14),
          },
        ],
      },
    ])
    const view = renderWithProviders(<Portal />)
    const button = await view.findByRole("button", { name: "Vollmacht herunterladen" })
    expect(view.getByText(/PDF, 2 KB/)).toBeInTheDocument()
    fetchSpy!.mockImplementation((async () =>
      Response.json({ code: "NOT_FOUND" }, { status: 404 })) as never)
    await userEvent.setup().click(button)
    expect(await view.findByRole("alert")).toBeInTheDocument()
    expect(String(fetchSpy!.mock.calls.at(-1)![0])).toEndWith("/api/portal/c1/documents/d1/file")
  })

  test("says when there is no access", async () => {
    serve([])
    const view = renderWithProviders(<Portal />)
    expect(await view.findByText("Zurzeit hat Sie keine Kanzlei freigeschaltet.")).toBeInTheDocument()
  })
})

describe("PortalInvitation", () => {
  const invitation = {
    id: "a1",
    email: "anna@advoc8.test",
    organizationName: "Kanzlei Westend",
    hasAccount: false,
  }

  test("creates the account and opens the portal", async () => {
    const calls = serve([])
    const actor = userEvent.setup()
    const view = renderWithProviders(<PortalInvitation invitation={invitation} token="t1" />)
    await actor.type(view.getByLabelText("Ihr Name"), "Anna Schmidt")
    await actor.type(view.getByLabelText("Passwort", { selector: "input" }), "sicheres-passwort")
    await actor.type(
      view.getByLabelText("Passwort wiederholen", { selector: "input" }),
      "sicheres-passwort"
    )
    await actor.click(view.getByRole("button", { name: "Zugang einrichten" }))
    await waitFor(() => expect(view.router.replace).toHaveBeenCalledWith("/portal"))
    expect(calls.map(({ path }) => path)).toEqual([
      "/api/auth/sign-up/email",
      "/api/auth/sign-in/email",
      "/api/portal/accept",
    ])
    expect(calls[0].body).toMatchObject({ portalAccessId: "a1", portalToken: "t1" })
  })

  test.each([
    [null, undefined, "Einladung nicht gefunden."],
    [invitation, "andere@advoc8.test", /Sie sind als andere@advoc8.test angemeldet/],
    [{ ...invitation, hasAccount: true }, undefined, /Sie haben bereits ein Konto/],
    [{ ...invitation, hasAccount: true }, "anna@advoc8.test", "Portal öffnen"],
  ])("handles other situations (%#)", (details, currentEmail, text) => {
    const view = renderWithProviders(
      <PortalInvitation invitation={details} token="t1" currentEmail={currentEmail} />
    )
    expect(view.getByText(text)).toBeInTheDocument()
    expect(view.queryByLabelText("Ihr Name")).not.toBeInTheDocument()
  })
})
