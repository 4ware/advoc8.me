import "@/tests/setup"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { PortalCase, PortalClient, PortalInvoice } from "@/features/portal/types/portal"
import { renderWithProviders } from "@/tests/render"
import { Portal } from "./portal"
import { PortalInvitation } from "./portal-invitation"
import { PortalNewsPanel } from "./portal-news"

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

const file = {
  id: "d1",
  title: "Vollmacht",
  fileName: "Vollmacht.pdf",
  fileType: "application/pdf" as const,
  size: 2048,
  sharedAt: Date.UTC(2026, 11, 14),
  fromClient: false,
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
  cases: [],
  documents: [],
  invoices: [],
  intake: null,
  communications: [
    {
      id: "e1",
      channel: "portal",
      direction: "outbound",
      occurredAt: Date.UTC(2026, 11, 14, 9),
      subject: "Neuigkeiten",
      content: "Der Termin steht.",
      authorName: "Julia Meyer",
      isUnread: true,
    },
  ],
}
const invoice = (more: Partial<PortalInvoice>): PortalInvoice => ({
  id: "r1",
  number: "2026-0001",
  kind: "interim",
  state: "open",
  issuedOn: "2026-12-01",
  dueOn: "2026-12-15",
  due: 119_00,
  received: 0,
  open: 119_00,
  file: { ...file, id: "d9", title: "Rechnung 2026-0001" },
  ...more,
})
const releasedCase: PortalCase = {
  id: "k1",
  reference: "12/26",
  title: "Kündigungsschutz",
  area: "labor",
  status: "open",
  responsible: "Julia Meyer",
  openedOn: "2026-12-01",
  closedOn: null,
  note: "Die Klage ist eingereicht.",
  noteAt: Date.UTC(2026, 11, 14),
}
const intake: NonNullable<PortalClient["intake"]> = {
  status: "requested",
  note: "Bitte mit Datum",
  submittedAt: null,
  data: {
    type: "person",
    salutation: "",
    firstName: "Anna",
    lastName: "Schmidt",
    companyName: "",
    birthDate: "",
    registerNumber: "",
    taxId: "",
    email: "anna@advoc8.test",
    phone: "",
    street: "",
    postalCode: "",
    city: "",
    country: "Deutschland",
    area: "other",
    subject: "",
    description: "",
    opponents: "",
    deadlines: "",
    insurance: "",
    emailConsent: false,
  },
}

describe("Portal", () => {
  test("starts with what there is to do and the released cases", async () => {
    serve([
      {
        ...portalClient,
        cases: [releasedCase],
        intake,
        invoices: [invoice({}), invoice({ id: "r2", state: "paid", open: 0 })],
      },
    ])
    const view = renderWithProviders(<Portal />)
    expect(await view.findByText("Die Klage ist eingereicht.")).toBeInTheDocument()
    expect(view.getByText("Laufend")).toBeInTheDocument()
    expect(view.getByText(/Zuständig: Julia Meyer/)).toBeInTheDocument()
    expect(view.getByText("Sie haben eine neue Nachricht.")).toBeInTheDocument()
    expect(view.getByText(/Eine Rechnung über 119,00\s€ ist offen/)).toBeInTheDocument()
    expect(view.getByRole("link", { name: "Mandatsaufnahme ausfüllen" })).toHaveAttribute(
      "href",
      "/portal?client=c1&tab=intake"
    )
    expect(view.getByRole("link", { name: "Nachrichten (1 neu)" })).toBeInTheDocument()
  })

  test("marks messages as read and answers them", async () => {
    const calls = serve([portalClient])
    const actor = userEvent.setup()
    const view = renderWithProviders(<Portal tab="messages" />)
    expect(await view.findByText("Der Termin steht.")).toBeInTheDocument()
    expect(view.getByText("Neu")).toBeInTheDocument()
    await waitFor(() =>
      expect(calls).toEqual([{ path: "/api/portal/c1/messages/read", body: { ids: ["e1"] } }])
    )

    await actor.click(view.getByRole("button", { name: "Nachricht senden" }))
    expect(await view.findByText("Bitte geben Sie eine Nachricht ein.")).toBeInTheDocument()
    await actor.click(view.getByRole("button", { name: "Auf „Neuigkeiten“ antworten" }))
    expect(view.getByLabelText("Betreff")).toHaveValue("AW: Neuigkeiten")
    await actor.type(view.getByLabelText("Nachricht"), "Ich komme.")
    await actor.click(view.getByRole("button", { name: "Nachricht senden" }))
    expect(await view.findByText("Ihre Nachricht ist bei der Kanzlei.")).toBeInTheDocument()
    expect(calls.at(-1)).toEqual({
      path: "/api/portal/c1/messages",
      body: { subject: "AW: Neuigkeiten", content: "Ich komme." },
    })
    expect(view.getByLabelText("Betreff")).toHaveValue("")
  })

  test("separates shared documents from own uploads", async () => {
    serve([
      {
        ...portalClient,
        documents: [file, { ...file, id: "d2", title: "Bescheid", fromClient: true }],
      },
    ])
    const view = renderWithProviders(<Portal tab="documents" />)
    const shared = within(await view.findByRole("region", { name: "Von Ihrer Kanzlei" }))
    expect(shared.getByText(/PDF, 2 KB · freigegeben am/)).toBeInTheDocument()
    expect(shared.queryByText("Bescheid")).not.toBeInTheDocument()
    const own = within(view.getByRole("region", { name: "Von Ihnen" }))
    expect(own.getByText(/hochgeladen am/)).toBeInTheDocument()

    fetchSpy!.mockImplementation((async () =>
      Response.json({ code: "NOT_FOUND" }, { status: 404 })) as never)
    await userEvent
      .setup()
      .click(shared.getByRole("button", { name: "Vollmacht herunterladen" }))
    expect(await view.findByRole("alert")).toBeInTheDocument()
    expect(String(fetchSpy!.mock.calls.at(-1)![0])).toEndWith("/api/portal/c1/documents/d1/file")
  })

  test("adds up only what can still be paid", async () => {
    serve([
      {
        ...portalClient,
        invoices: [
          invoice({ state: "overdue", received: 19_00, open: 100_00 }),
          invoice({ id: "r2", number: "2026-0002", state: "cancelled", open: 0 }),
          invoice({ id: "r3", number: "2026-0003", state: "credit", open: -10_00 }),
        ],
      },
    ])
    const view = renderWithProviders(<Portal tab="invoices" />)
    expect(await view.findByText("Überfällig")).toBeInTheDocument()
    expect(view.getByText(/noch 100,00\s€ offen, zu zahlen bis 15.12.2026/)).toBeInTheDocument()
    expect(view.getByText(/10,00\s€ zu Ihren Gunsten/)).toBeInTheDocument()
    expect(view.getByText("Storniert")).toBeInTheDocument()
    expect(view.getByText(/^Offen:/)).toHaveTextContent(/100,00/)
  })

  test("sends the intake once it is complete", async () => {
    const calls = serve([{ ...portalClient, communications: [], intake }])
    const actor = userEvent.setup()
    const view = renderWithProviders(<Portal tab="intake" />)
    expect(await view.findByText("Bitte mit Datum")).toBeInTheDocument()
    expect(view.getByLabelText("Nachname")).toHaveValue("Schmidt")
    const submit = view.getByRole("button", { name: "Angaben an die Kanzlei senden" })
    await actor.click(submit)
    expect(await view.findByText("Bitte prüfen Sie die markierten Felder.")).toBeInTheDocument()
    expect(calls).toEqual([])
    await actor.type(view.getByLabelText("Worum geht es?"), "Kündigung")
    await actor.type(view.getByLabelText(/Was ist passiert/), "Mir wurde gekündigt.")
    await actor.click(view.getByLabelText(/darf mir auch per E-Mail/))
    await actor.click(submit)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toMatchObject({
      path: "/api/portal/c1/intake",
      body: { subject: "Kündigung", lastName: "Schmidt", area: "other", emailConsent: true },
    })
  })

  test("shows sent answers without a form", async () => {
    serve([
      {
        ...portalClient,
        intake: {
          ...intake,
          status: "submitted",
          submittedAt: Date.UTC(2026, 11, 14),
          data: { ...intake.data, subject: "Kündigung" },
        },
      },
    ])
    const view = renderWithProviders(<Portal tab="intake" />)
    expect(await view.findByText(/Ihre Angaben sind bei der Kanzlei/)).toBeInTheDocument()
    expect(view.getByText("Kündigung")).toBeInTheDocument()
    expect(view.queryByRole("button")).not.toBeInTheDocument()
  })

  test("switches between several mandates", async () => {
    serve([portalClient, { ...portalClient, clientId: "c2", organizationName: "Kanzlei Nord" }])
    const view = renderWithProviders(<Portal clientId="c2" />)
    expect(await view.findByRole("heading", { level: 1 })).toHaveTextContent("Kanzlei Nord")
    expect(view.getByRole("link", { name: /^Kanzlei Westend/ })).toHaveAttribute(
      "href",
      "/portal?client=c1&tab=overview"
    )
  })

  test("shows clients their own data and lets them download it", async () => {
    const requests: string[] = []
    let isBroken = false
    let answer = () => {}
    const answered = new Promise<void>((resolve) => (answer = resolve))
    fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
      input: RequestInfo | URL,
      init?: RequestInit
    ) => {
      if ((init?.method ?? "GET") === "GET") return Response.json([portalClient])
      requests.push(new URL(String(input)).pathname)
      await answered
      return isBroken
        ? Response.json({ code: "FAILED" }, { status: 500 })
        : Response.json({ fileName: "daten.json", data: { Name: "Anna Schmidt" } })
    }) as typeof fetch)
    const files: Blob[] = []
    const createUrl = spyOn(URL, "createObjectURL").mockImplementation((file) => {
      files.push(file as Blob)
      return "blob:x"
    })
    try {
      const view = renderWithProviders(<Portal tab="data" />)
      const panel = within(await view.findByRole("region", { name: "Ihre Daten" }))
      expect(panel.getByText("Adresse").nextSibling).toHaveTextContent("Berlin")
      expect(panel.getByText("Telefon").nextSibling).toHaveTextContent("–")

      const download = panel.getByRole("button", { name: "Daten herunterladen" })
      await userEvent.click(download)
      // A second click must not ask again while the first is under way.
      await waitFor(() => expect(download).toBeDisabled())
      await userEvent.click(download)
      answer()
      await waitFor(() => expect(files).toHaveLength(1))
      expect(requests).toEqual(["/api/portal/c1/export"])
      expect(JSON.parse(await files[0].text())).toEqual({ Name: "Anna Schmidt" })

      isBroken = true
      await userEvent.click(download)
      expect(await panel.findByText(/Das hat leider nicht geklappt/)).toBeInTheDocument()
      expect(files).toHaveLength(1)
    } finally {
      createUrl.mockRestore()
    }
  })

  test("says when there is no access", async () => {
    serve([])
    const view = renderWithProviders(<Portal />)
    expect(await view.findByText("Zurzeit hat Sie keine Kanzlei freigeschaltet.")).toBeInTheDocument()
  })
})

describe("PortalNewsPanel", () => {
  const news = { clientId: "c1", clientName: "Anna Schmidt", messages: 2, documents: 1, hasIntake: true }

  test("leads to everything that is new", async () => {
    serve([news] as never)
    const view = renderWithProviders(<PortalNewsPanel />)
    expect(await view.findByRole("link", { name: "2 Nachrichten" })).toHaveAttribute(
      "href",
      "/clients/c1?tab=history"
    )
    expect(view.getByRole("link", { name: "1 Dokument" })).toBeInTheDocument()
    expect(view.getByRole("link", { name: "Mandatsaufnahme prüfen" })).toBeInTheDocument()
  })

  test("never hides that loading failed", async () => {
    serve([])
    fetchSpy!.mockImplementation((async () =>
      Response.json({ code: "FORBIDDEN" }, { status: 403 })) as never)
    const view = renderWithProviders(<PortalNewsPanel />)
    expect(await view.findByRole("alert")).toBeInTheDocument()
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
