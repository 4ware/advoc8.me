import "@/tests/setup"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { calculateInvoice } from "@/features/billing/lib/calculate"
import {
  defaultTerms,
  type InvoiceDetail,
  type InvoiceListItem,
  type TimeEntry,
  type Timer,
} from "@/features/billing/types/billing"
import type { CaseDetail } from "@/features/cases/types/case"
import { getToday } from "@/features/clients/lib/retention"
import type { ClientDetail } from "@/features/clients/types/client"
import { renderWithProviders } from "@/tests/render"
import { CaseBilling } from "./case-billing"
import { ClientRatesPanel } from "./client-rates"
import { ClientTimesPanel } from "./client-times"
import { InvoiceList } from "./invoice-list"
import { InvoiceView } from "./invoice-view"
import { BillingSettingsPanel } from "./settings-form"
import { Times } from "./times"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

type Call = { method: string; path: string; search: string; body?: unknown }
const failure = (code = "FAILED", status = 500) => Response.json({ code }, { status })

/** Answers requests by path; anything else is an empty success. */
function serve(answers: Record<string, unknown> = {}) {
  const calls: Call[] = []
  const all: Record<string, unknown> = {
    "clients/colleagues": [{ userId: "u1", name: "Julia Meyer" }, { userId: "u2", name: "Lukas Weber" }],
    cases: { cases: [], total: 0 },
    "billing/settings": { settings: null, canManage: true },
    "billing/terms/k1": { ...defaultTerms, rates },
    "billing/times": { entries: [], total: 0, minutes: 0, billableMinutes: 0 },
    "billing/timers": [],
    "billing/invoices": { invoices: [], total: 0, openSum: 0, overdueSum: 0 },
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
const sent = (calls: Call[], method: string, path: string) =>
  calls.filter((call) => call.method === method && call.path === path).map(({ body }) => body)

const rates = { lawyer: 320_00, employee: null, trainee: 120_00 }
const item = { id: "k1", clientId: "c1", status: "open" } as CaseDetail
const timer = (more: Partial<Timer> = {}): Timer => ({
  caseId: "k1",
  caseReference: "12/26",
  caseTitle: "Schmidt ./. Nordbau",
  isRunning: true,
  seconds: 3909,
  ...more,
})
const entry = (more: Partial<TimeEntry> = {}): TimeEntry => ({
  id: "z1",
  clientId: "c1",
  clientName: "Anna Schmidt",
  caseId: "k1",
  caseReference: "12/26",
  caseTitle: "Schmidt ./. Nordbau",
  performedOn: "2026-12-01",
  activity: "drafting",
  description: "Klageschrift entworfen",
  minutes: 66,
  billable: true,
  hourlyRate: 300_00,
  userName: "Julia Meyer",
  invoiceId: null,
  canEdit: true,
  ...more,
})
const listItem = (more: Partial<InvoiceListItem> = {}): InvoiceListItem => ({
  id: "r1",
  number: "2026-0001",
  kind: "final",
  status: "issued",
  caseId: "k1",
  caseReference: "12/26",
  caseTitle: "Schmidt ./. Nordbau",
  clientId: "c1",
  clientName: "Anna Schmidt",
  issuedOn: "2026-12-01",
  dueOn: "2026-12-10",
  due: 119_00,
  received: 0,
  open: 119_00,
  isOverdue: true,
  ...more,
})
const time = {
  id: "z1",
  performedOn: "2026-12-01",
  activity: "drafting" as const,
  description: "Klageschrift entworfen",
  userName: "Julia Meyer",
  minutes: 66,
  hourlyRate: 300_00,
  amount: 330_00,
}
const detail = (more: Partial<InvoiceDetail> = {}): InvoiceDetail => ({
  ...listItem(),
  draft: null,
  availableTimes: [],
  calculation: calculateInvoice({
    items: [{ type: "custom", label: "Honorar", amount: 100_00, taxable: true }],
    times: [],
    vatRate: 19,
    deductions: [],
  }),
  serviceFrom: "2026-12-01",
  serviceTo: "2026-12-01",
  introduction: "",
  terms: { ...defaultTerms, disputeValue: 10_000_00 },
  caseOpenedOn: "2026-12-01",
  isCompany: false,
  hasSettings: true,
  hasAddress: true,
  payments: [],
  documentId: "d1",
  cancelReason: "",
  related: null,
  settledBy: null,
  ...more,
})
const draft = (more: Partial<InvoiceDetail> = {}) =>
  detail({
    number: null,
    status: "draft",
    documentId: null,
    draft: {
      items: [],
      entryIds: [],
      serviceFrom: "2026-12-01",
      serviceTo: "2026-12-10",
      introduction: "",
    },
    ...more,
  })

describe("case", () => {
  test("books the timer with its time, after pausing it", async () => {
    const calls = serve({ "billing/timers": [timer()], "POST billing/times": { id: "z9" } })
    const view = renderWithProviders(<CaseBilling item={item} />)
    const user = userEvent.setup()
    expect(await view.findByRole("timer")).toHaveTextContent("1:05:09")
    await user.click(view.getByRole("button", { name: "Zeit buchen" }))
    expect(sent(calls, "POST", "billing/timers/k1/pause")).toHaveLength(1)
    const dialog = within(await within(document.body).findByRole("dialog"))
    expect(dialog.getByLabelText("Dauer (Std.)")).toHaveValue("1:06")
    await user.click(dialog.getByRole("button", { name: "Zeit speichern" }))
    expect(await dialog.findByText("Bitte beschreiben Sie die Tätigkeit.")).toBeInTheDocument()
    await user.type(dialog.getByLabelText(/^Beschreibung/), "Telefonat mit Gericht")
    await user.selectOptions(dialog.getByLabelText("Tätigkeit"), "Telefonat")
    await user.click(dialog.getByRole("button", { name: "Zeit speichern" }))
    await waitFor(() =>
      expect(sent(calls, "POST", "billing/times")).toEqual([
        {
          caseId: "k1",
          fromTimer: true,
          performedOn: getToday(),
          activity: "call",
          description: "Telefonat mit Gericht",
          minutes: 66,
          billable: true,
          hourlyRate: null,
        },
      ])
    )
  })

  test("closed cases start no timer, and billed times can't be changed", async () => {
    serve({
      "billing/times": {
        entries: [entry({ invoiceId: "r1", canEdit: false })],
        total: 1,
        minutes: 66,
        billableMinutes: 66,
      },
    })
    const view = renderWithProviders(<CaseBilling item={{ ...item, status: "closed" }} />)
    expect(await view.findByRole("link", { name: "Zur Rechnung" })).toHaveAttribute("href", "/billing/r1")
    expect(view.queryByRole("button", { name: "Timer starten" })).not.toBeInTheDocument()
    expect(view.queryByRole("button", { name: /bearbeiten$/ })).not.toBeInTheDocument()
  })

  test("the hourly rate is checked and saved in cents", async () => {
    const calls = serve()
    const view = renderWithProviders(<CaseBilling item={item} />)
    const user = userEvent.setup()
    await user.click(await view.findByRole("button", { name: "Vergütung ändern" }))
    const dialog = within(await within(document.body).findByRole("dialog"))
    await user.selectOptions(dialog.getByLabelText("Abrechnung"), "Stundensatz")
    await user.type(dialog.getByLabelText("Eigener Satz in € (optional)"), "viel")
    await user.click(dialog.getByRole("button", { name: "Vergütung speichern" }))
    expect(await dialog.findByText(/^Bitte geben Sie einen Betrag ein/)).toBeInTheDocument()
    await user.clear(dialog.getByLabelText("Eigener Satz in € (optional)"))
    await user.type(dialog.getByLabelText("Eigener Satz in € (optional)"), "280,50")
    await user.click(dialog.getByRole("button", { name: "Vergütung speichern" }))
    await waitFor(() =>
      expect(sent(calls, "PUT", "billing/terms/k1")).toEqual([
        { terms: { ...defaultTerms, model: "hourly", hourlyRate: 280_50 }, applyRate: false },
      ])
    )
  })

  test("interim invoices are offered only for hourly rates", async () => {
    const calls = serve({
      "billing/terms/k1": { ...defaultTerms, model: "hourly", rates },
      "POST billing/invoices": { id: "r7" },
    })
    const view = renderWithProviders(<CaseBilling item={item} />)
    await userEvent.setup().click(await view.findByRole("button", { name: "Zwischenrechnung entwerfen" }))
    await waitFor(() => expect(view.router.push).toHaveBeenCalledWith("/billing/r7"))
    expect(sent(calls, "POST", "billing/invoices")).toEqual([{ caseId: "k1", kind: "interim" }])
    // Without a rate of its own, the case shows the client's.
    expect(view.getByText(/Anwalt: 320,00/)).toHaveTextContent("Mitarbeiter: nicht hinterlegt")
    cleanup()
    fetchSpy?.mockRestore()
    serve()
    const rvg = renderWithProviders(<CaseBilling item={item} />)
    expect(await rvg.findByText("Gesetzliche Vergütung (RVG)")).toBeInTheDocument()
    expect(rvg.queryByRole("button", { name: "Zwischenrechnung entwerfen" })).not.toBeInTheDocument()
  })
})

describe("times", () => {
  test("start with the user's own and can be filtered", async () => {
    const calls = serve({
      "billing/times": { entries: [entry()], total: 250, minutes: 600, billableMinutes: 540 },
    })
    const view = renderWithProviders(<Times userId="u1" />)
    expect(await view.findByText("Klageschrift entworfen")).toBeInTheDocument()
    expect(view.getByText(/^10:00 Std\. insgesamt, davon 9:00 Std\./)).toHaveTextContent("1 von 250")
    expect(calls.find(({ path }) => path === "billing/times")!.search).toContain("person=u1")
    const user = userEvent.setup()
    await user.selectOptions(view.getByLabelText("Nach Abrechnung filtern"), "Noch abzurechnen")
    await waitFor(() => expect(calls.at(-1)!.search).toContain("state=unbilled"))
  })

  test("need a case", async () => {
    const calls = serve()
    const view = renderWithProviders(<Times userId="u1" />)
    const user = userEvent.setup()
    await user.click(view.getByRole("button", { name: "Zeit erfassen" }))
    const dialog = within(await within(document.body).findByRole("dialog"))
    await user.type(dialog.getByLabelText(/^Beschreibung/), "Recherche")
    await user.type(dialog.getByLabelText("Dauer (Std.)"), "abc")
    await user.click(dialog.getByRole("button", { name: "Zeit speichern" }))
    expect(await dialog.findByText("Bitte zum Beispiel 1:30 oder 90 eingeben.")).toBeInTheDocument()
    await user.clear(dialog.getByLabelText("Dauer (Std.)"))
    await user.type(dialog.getByLabelText("Dauer (Std.)"), "1,5")
    await user.click(dialog.getByRole("button", { name: "Zeit speichern" }))
    expect(await dialog.findByText("Bitte wählen Sie eine Akte aus.")).toBeInTheDocument()
    expect(sent(calls, "POST", "billing/times")).toEqual([])
  })
})

describe("client times", () => {
  const client = { id: "c1", name: "Anna Schmidt" } as ClientDetail
  const unassigned = entry({ caseId: null, caseReference: null, caseTitle: null })
  const cases = {
    cases: [{ id: "k1", clientId: "c1", reference: "12/26", title: "Schmidt ./. Nordbau", status: "open" }],
    total: 1,
  }
  const listed = { entries: [unassigned], total: 1, minutes: 66, billableMinutes: 66 }

  test("are recorded without a case", async () => {
    const calls = serve({ cases, "POST billing/times": { id: "z9" } })
    const view = renderWithProviders(<ClientTimesPanel client={client} />)
    const user = userEvent.setup()
    expect(await view.findByText("Noch keine Zeiten erfasst.")).toBeInTheDocument()
    expect(calls.find(({ path }) => path === "billing/times")!.search).toBe("?clientId=c1")
    await user.click(view.getByRole("button", { name: "Zeit erfassen" }))
    const dialog = within(await within(document.body).findByRole("dialog"))
    expect(dialog.getByLabelText("Akte (optional)")).toHaveValue("")
    await user.type(dialog.getByLabelText(/^Beschreibung/), "Erstgespräch")
    await user.type(dialog.getByLabelText("Dauer (Std.)"), "0:30")
    await user.click(dialog.getByRole("button", { name: "Zeit speichern" }))
    await waitFor(() => expect(sent(calls, "POST", "billing/times")).toHaveLength(1))
    const [body] = sent(calls, "POST", "billing/times")
    expect(body).toMatchObject({ clientId: "c1", minutes: 30, fromTimer: false })
    expect(body).not.toHaveProperty("caseId")
  })

  test("are assigned to a case at its rate", async () => {
    const calls = serve({ cases, "billing/times": listed })
    const view = renderWithProviders(<ClientTimesPanel client={client} />)
    const user = userEvent.setup()
    expect(await view.findByText(/^Ohne Akte/)).toBeInTheDocument()
    await user.click(view.getByRole("button", { name: /bearbeiten$/ }))
    const dialog = within(await within(document.body).findByRole("dialog"))
    expect(dialog.getByLabelText("Satz in €")).toHaveValue("300,00")
    await dialog.findByRole("option", { name: "12/26 Schmidt ./. Nordbau" })
    await user.selectOptions(dialog.getByLabelText("Akte (optional)"), "k1")
    expect(dialog.getByLabelText("Satz in €")).toHaveValue("")
    await user.click(dialog.getByRole("button", { name: "Änderungen speichern" }))
    await waitFor(() => expect(sent(calls, "PATCH", "billing/times/z1")).toHaveLength(1))
    expect(sent(calls, "PATCH", "billing/times/z1")[0]).toMatchObject({ caseId: "k1", hourlyRate: null })
  })

  test("without a case are pointed out where invoices are written", async () => {
    serve({ "billing/times": listed })
    const view = renderWithProviders(<CaseBilling item={item} />)
    expect(await view.findByRole("link", { name: "Ansehen und zuordnen" })).toHaveAttribute(
      "href",
      "/clients/c1?tab=times"
    )
  })

  test("give no false all-clear when loading fails", async () => {
    serve({ "billing/times": failure() })
    const view = renderWithProviders(<ClientTimesPanel client={client} />)
    expect(await view.findByRole("alert")).toBeInTheDocument()
    expect(view.queryByText("Noch keine Zeiten erfasst.")).not.toBeInTheDocument()
  })
})

describe("open items", () => {
  test("show sums and what is overdue", async () => {
    const calls = serve({
      "billing/invoices": { invoices: [listItem()], total: 1, openSum: 119_00, overdueSum: 119_00 },
    })
    const view = renderWithProviders(<InvoiceList />)
    expect(await view.findByRole("link", { name: "Schlussrechnung 2026-0001" })).toHaveAttribute("href", "/billing/r1")
    expect(view.getByText("Überfällig")).toBeInTheDocument()
    expect(view.getAllByText(/^119,00/)).toHaveLength(3)
    expect(view.getByRole("link", { name: "Rechnungsangaben Ihrer Kanzlei" })).toBeInTheDocument()
    await userEvent.setup().selectOptions(view.getByLabelText("Ansicht"), "all")
    await waitFor(() => expect(calls.some(({ search }) => search.includes("view=all"))).toBe(true))
  })

  test("give no false all-clear when loading fails", async () => {
    serve({ "billing/invoices": failure() })
    const view = renderWithProviders(<InvoiceList />)
    expect(await view.findByText(/^Das hat leider nicht geklappt/)).toBeInTheDocument()
    expect(view.queryByText(/^0,00/)).not.toBeInTheDocument()
    expect(view.queryByText(/^Keine offenen Posten/)).not.toBeInTheDocument()
  })
})

describe("draft", () => {
  test("adds fees by the schedule and issues exactly what is shown", async () => {
    const calls = serve({ "billing/invoices/r1": draft() })
    const view = renderWithProviders(<InvoiceView invoiceId="r1" />)
    const user = userEvent.setup()
    const add = async (fill: (dialog: ReturnType<typeof within>) => Promise<void>) => {
      await user.click(await view.findByRole("button", { name: "Position hinzufügen" }))
      const dialog = within(await within(document.body).findByRole("dialog"))
      await fill(dialog)
      await user.click(dialog.getByRole("button", { name: "Position hinzufügen" }))
    }
    await add(async (dialog) => {
      expect(dialog.getByLabelText("Gegenstandswert in €")).toHaveValue("10000,00")
      await user.clear(dialog.getByLabelText("Satz"))
      await user.type(dialog.getByLabelText("Satz"), "2,6")
      await user.click(dialog.getByRole("button", { name: "Position hinzufügen" }))
      expect(await dialog.findByText("Dieser Satz ist für die Gebühr nicht vorgesehen.")).toBeInTheDocument()
      await user.selectOptions(dialog.getByLabelText("Position"), "3100 Verfahrensgebühr")
      expect(dialog.getByLabelText("Satz")).toHaveValue("1,3")
    })
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull())
    await add(async (dialog) => {
      await user.selectOptions(dialog.getByLabelText("Position"), "postal")
    })
    const sums = within(await view.findByLabelText("Summen"))
    expect(sums.getByText(/^867,60/)).toBeInTheDocument()
    expect(sums.getByText(/^1\.032,44/)).toBeInTheDocument()
    await user.click(view.getByRole("button", { name: "Rechnung stellen" }))
    const dialog = within(await within(document.body).findByRole("dialog"))
    expect(dialog.getByText(/1\.032,44/)).toBeInTheDocument()
    await user.click(dialog.getByRole("button", { name: "Verbindlich stellen" }))
    await waitFor(() =>
      expect(sent(calls, "POST", "billing/invoices/r1/issue")).toEqual([{ expectedDue: 1032_44 }])
    )
    expect(sent(calls, "PUT", "billing/invoices/r1")).toEqual([
      {
        items: [
          { type: "value-fee", vv: "3100", value: 10_000_00, rate: 130, note: "" },
          { type: "postal" },
        ],
        entryIds: [],
        serviceFrom: "2026-12-01",
        serviceTo: "2026-12-10",
        introduction: "",
      },
    ])
  })

  test("counts only the chosen times", async () => {
    serve({ "billing/invoices/r1": draft({ availableTimes: [time] }) })
    const view = renderWithProviders(<InvoiceView invoiceId="r1" />)
    const checkbox = await view.findByRole("checkbox", { name: /Klageschrift entworfen/ })
    const sums = within(view.getByLabelText("Summen"))
    expect(sums.getAllByText(/^0,00/).length).toBeGreaterThan(0)
    await userEvent.setup().click(checkbox)
    expect(sums.getByText(/^392,70/)).toBeInTheDocument()
  })

  test("points out what is missing or has to be checked", async () => {
    serve({
      "billing/invoices/r1": draft({
        hasSettings: false,
        hasAddress: false,
        isCompany: true,
        caseOpenedOn: "2025-05-31",
        draft: {
          items: [{ type: "value-fee", vv: "3100", value: 10_000_00, rate: 130, note: "" }],
          entryIds: [],
          serviceFrom: "",
          serviceTo: "",
          introduction: "",
        },
      }),
    })
    const hints = await renderWithProviders(<InvoiceView invoiceId="r1" />).findByLabelText("Bitte prüfen")
    expect(within(hints).getAllByRole("listitem")).toHaveLength(4)
    expect(hints).toHaveTextContent("§ 60 RVG")
  })
})

describe("issued invoice", () => {
  test("suggests the open amount as payment", async () => {
    const calls = serve({ "billing/invoices/r1": detail({ open: 19_00, received: 100_00 }) })
    const view = renderWithProviders(<InvoiceView invoiceId="r1" />)
    const user = userEvent.setup()
    await user.click(await view.findByRole("button", { name: "Zahlung erfassen" }))
    const dialog = within(await within(document.body).findByRole("dialog"))
    expect(dialog.getByLabelText("Betrag in €")).toHaveValue("19,00")
    await user.click(dialog.getByRole("button", { name: "Zahlung buchen" }))
    await waitFor(() =>
      expect(sent(calls, "POST", "billing/invoices/r1/payments")).toEqual([
        { kind: "received", amount: 19_00, paidOn: getToday(), note: "" },
      ])
    )
  })

  test("settled advances take no payments and can't be cancelled", async () => {
    serve({
      "billing/invoices/r1": detail({
        kind: "advance",
        open: 0,
        settledBy: { id: "r2", number: "2026-0002" },
      }),
    })
    const view = renderWithProviders(<InvoiceView invoiceId="r1" />)
    expect(await view.findByRole("link", { name: "2026-0002" })).toHaveAttribute("href", "/billing/r2")
    expect(view.queryByRole("button", { name: "Zahlung erfassen" })).not.toBeInTheDocument()
    expect(view.queryByRole("button", { name: "Rechnung stornieren" })).not.toBeInTheDocument()
  })

  test("explains why it can't be cancelled", async () => {
    serve({
      "billing/invoices/r1": detail(),
      "POST billing/invoices/r1/cancel": failure("HAS_PAYMENTS", 409),
    })
    const view = renderWithProviders(<InvoiceView invoiceId="r1" />)
    const user = userEvent.setup()
    await user.click(await view.findByRole("button", { name: "Rechnung stornieren" }))
    const dialog = within(await within(document.body).findByRole("dialog"))
    await user.type(dialog.getByLabelText(/^Grund/), "Falsch")
    await user.click(dialog.getByRole("button", { name: "Verbindlich stornieren" }))
    expect(await dialog.findByText(/sind Zahlungen gebucht/)).toBeInTheDocument()
  })
})

describe("client rates", () => {
  test("are entered by position, and empty ones stay without", async () => {
    const calls = serve({ "billing/clients/c1/rates": { rates, usualRates: { ...rates, employee: 250_00 } } })
    const view = renderWithProviders(<ClientRatesPanel client={{ id: "c1" } as ClientDetail} />)
    const user = userEvent.setup()
    expect(await view.findByLabelText("Anwalt in €")).toHaveValue("320,00")
    expect(view.getByLabelText("Mitarbeiter in €")).toHaveValue("")
    expect(view.getByLabelText("Mitarbeiter in €")).toHaveAttribute("placeholder", "Üblich: 250,00")
    await user.clear(view.getByLabelText("Referendar in €"))
    await user.type(view.getByLabelText("Referendar in €"), "140")
    await user.click(view.getByRole("button", { name: "Stundensätze speichern" }))
    expect(await view.findByText("Die Stundensätze sind gespeichert.")).toBeInTheDocument()
    expect(sent(calls, "PUT", "billing/clients/c1/rates")).toEqual([
      { rates: { ...rates, trainee: 140_00 }, applyRate: false },
    ])
  })
})

describe("settings", () => {
  test("are checked and saved", async () => {
    const calls = serve()
    const view = renderWithProviders(<BillingSettingsPanel />)
    const user = userEvent.setup()
    await user.type(await view.findByLabelText("IBAN"), "DE00 1234")
    await user.click(view.getByRole("button", { name: "Angaben speichern" }))
    expect(await view.findByText("Bitte geben Sie eine gültige IBAN ein.")).toBeInTheDocument()
    expect(view.getByText("Bitte geben Sie Straße und Hausnummer ein.")).toBeInTheDocument()
    await user.type(view.getByLabelText("Straße und Hausnummer"), "Parkweg 3")
    await user.type(view.getByLabelText("Postleitzahl"), "60323")
    await user.type(view.getByLabelText("Ort"), "Frankfurt")
    await user.type(view.getByLabelText("Steuernummer oder USt-IdNr."), "DE123456789")
    await user.clear(view.getByLabelText("IBAN"))
    await user.type(view.getByLabelText("IBAN"), "DE89 3704 0044 0532 0130 00")
    await user.click(view.getByRole("button", { name: "Angaben speichern" }))
    expect(await view.findByText("Die Angaben sind gespeichert.")).toBeInTheDocument()
    expect(sent(calls, "PUT", "billing/settings")[0]).toMatchObject({ paymentDays: 14 })
  })
})
