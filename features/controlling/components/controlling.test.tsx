import "@/tests/setup"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { Controlling } from "@/features/controlling/components/controlling"
import { parseView } from "@/features/controlling/lib/view"
import { renderWithProviders } from "@/tests/render"

const today = "2026-12-15"
const revenue = {
  fees: 1500_00,
  previousFees: 1000_00,
  received: 595_00,
  advances: 200_00,
  unit: "month",
  buckets: [
    { key: "2026-01", fees: 2000_00, received: 595_00 },
    { key: "2026-02", fees: -500_00, received: 0 },
  ],
  byClient: [{ key: "c1", label: "Anna Schmidt", fees: 1500_00 }],
  byArea: [{ key: "labor", label: "Arbeitsrecht", fees: 1500_00 }],
  byResponsible: [{ key: "", label: "Niemand zugeordnet", fees: 1500_00 }],
}
const julia = {
  userId: "u1",
  name: "Julia Meyer",
  position: "lawyer",
  weeklyMinutes: 2400,
  hourlyCost: 80_00,
  minutes: 1200,
  billableMinutes: 900,
  targetMinutes: 2400,
}
const lukas = {
  ...julia,
  userId: "u2",
  name: "Lukas Weber",
  weeklyMinutes: null,
  hourlyCost: null,
  targetMinutes: null,
  minutes: 60,
  billableMinutes: 60,
}
const nordbau = {
  caseId: "k1",
  reference: "1/26",
  title: "Nordbau",
  clientId: "c1",
  clientName: "Anna Schmidt",
  minutes: 120,
  billableMinutes: 60,
  fees: 500_00,
  cost: 160_00 as number | null,
  unbilled: 0,
  advances: 0,
}
const lindner = { ...nordbau, caseId: "k2", title: "Lindner", clientId: "c2", clientName: "Lindner GmbH", cost: null }

let answers: Record<string, unknown>
let fail: number | null
let requests: Array<{ method: string; url: URL; body: unknown }>
let fetchSpy: ReturnType<typeof spyOn>
beforeEach(() => {
  fail = null
  requests = []
  answers = {
    revenue,
    utilization: { people: [julia, lukas] },
    cases: { cases: [nordbau, lindner], unassignedMinutes: 90 },
    receivables: {
      open: 338_00,
      overdue: 100_00,
      credit: 0,
      byAge: [
        { group: "current", open: 238_00, count: 1 },
        { group: "days60", open: 100_00, count: 1 },
      ],
      invoices: [
        {
          id: "i1",
          number: "2026-0001",
          kind: "interim",
          clientId: "c1",
          clientName: "Anna Schmidt",
          caseReference: "1/26",
          dueOn: "2026-11-14",
          daysOverdue: 31,
          open: 100_00,
        },
      ],
    },
    statistics: {
      newClients: 2,
      openedCases: 3,
      closedCases: 0,
      openCases: 5,
      averageCaseDays: null,
      averagePaymentDays: 1,
      paidInvoices: 1,
      byArea: [{ area: "labor", opened: 3 }],
      byActivity: [{ activity: "call", minutes: 90 }],
    },
  }
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    const url = new URL(String(input instanceof Request ? input.url : input))
    requests.push({
      method: init?.method ?? "GET",
      url,
      body: init?.body ? JSON.parse(String(init.body)) : null,
    })
    if (fail) return Response.json({ code: "FORBIDDEN" }, { status: fail })
    if (init?.method === "PUT") return Response.json({ ok: true })
    return Response.json(answers[url.pathname.split("/").at(-1)!])
  }) as never)
})
afterEach(() => {
  fetchSpy.mockRestore()
  cleanup()
})

const show = (params: Record<string, string> = {}) =>
  renderWithProviders(<Controlling view={parseView(params, today)} today={today} />)
/** Money and percent use protected spaces. */
const textOf = (element: HTMLElement) => element.textContent!.replaceAll(" ", " ")

describe("revenue", () => {
  test("shows sums, the year before and every month", async () => {
    const { findByLabelText, getByRole, getByLabelText } = show()
    const sums = textOf(await findByLabelText("Umsatz"))
    expect(sums).toContain("1.500,00 €")
    expect(sums).toContain("50 % mehr als im Vorjahreszeitraum")
    expect(sums).toContain("200,00 €")
    const chart = getByRole("group", { name: "Honorarumsatz (netto)" })
    const columns = within(chart).getAllByRole("listitem")
    expect(columns.map((column) => column.getAttribute("aria-label")!.replaceAll(" ", " "))).toEqual([
      "Januar 2026: 2.000,00 €",
      "Februar 2026: -500,00 €",
    ])
    const table = getByRole("table", { name: "Umsatz je Monat" })
    expect(within(table).getAllByRole("row")).toHaveLength(4)
    expect(
      within(getByLabelText("Umsatz nach Mandant")).getByRole("link", { name: "Anna Schmidt" })
    ).toHaveAttribute("href", "/clients/c1")
    expect(requests[0].url.search).toBe("?from=2026-01-01&to=2026-12-31")
  })

  test("shows no numbers when loading failed", async () => {
    fail = 403
    const { findByRole, queryByLabelText } = show()
    expect(await findByRole("alert")).toHaveTextContent("nur Inhaber und Administration")
    expect(queryByLabelText("Umsatz")).toBeNull()
  })
})

describe("period", () => {
  test("is kept in the address and by the tabs", async () => {
    const { getByLabelText, getByRole, router } = show({ tab: "time", period: "quarter" })
    expect(getByRole("link", { name: "Umsatz" })).toHaveAttribute(
      "href",
      "/controlling?tab=revenue&period=quarter"
    )
    await userEvent.selectOptions(getByLabelText("Zeitraum"), "last-year")
    expect(router.push).toHaveBeenLastCalledWith("/controlling?tab=time&period=last-year")
    await userEvent.selectOptions(getByLabelText("Zeitraum"), "custom")
    expect(router.push).toHaveBeenLastCalledWith(
      "/controlling?tab=time&period=custom&from=2026-10-01&to=2026-12-31"
    )
  })

  test("of one's own must not end before it starts", async () => {
    const { getByLabelText, getByRole, findByText, router } = show({
      period: "custom",
      from: "2026-03-01",
      to: "2026-03-31",
    })
    await userEvent.clear(getByLabelText("Bis"))
    await userEvent.type(getByLabelText("Bis"), "2026-02-01")
    await userEvent.click(getByRole("button", { name: "Anwenden" }))
    expect(await findByText(/Das Ende darf nicht vor dem Beginn liegen/)).toBeInTheDocument()
    expect(router.push).not.toHaveBeenCalled()
  })
})

describe("utilization", () => {
  test("leaves people without weekly hours out of the percentage", async () => {
    const { findByLabelText, getByRole } = show({ tab: "utilization" })
    const sums = textOf(await findByLabelText("Auslastung", { selector: "dl" }))
    expect(sums).toContain("50 %")
    expect(sums).toContain("1 Person ohne Wochenstunden nicht eingerechnet")
    const bars = getByRole("list", { name: "Auslastung je Person" })
    expect(within(bars).getAllByRole("listitem")).toHaveLength(1)
  })

  test("saves weekly hours and cost", async () => {
    const { findByRole } = show({ tab: "utilization" })
    await userEvent.click(
      await findByRole("button", { name: "Stunden und Kosten von Lukas Weber bearbeiten" })
    )
    const dialog = within(await findByRole("dialog"))
    await userEvent.type(dialog.getByLabelText("Wochenstunden"), "99")
    await userEvent.click(dialog.getByRole("button", { name: "Speichern" }))
    expect(await dialog.findByText(/Bitte geben Sie 0,5 bis 60 Stunden ein/)).toBeInTheDocument()
    await userEvent.clear(dialog.getByLabelText("Wochenstunden"))
    await userEvent.type(dialog.getByLabelText("Wochenstunden"), "38,5")
    await userEvent.type(dialog.getByLabelText("Interne Kosten je Stunde in €"), "45")
    await userEvent.click(dialog.getByRole("button", { name: "Speichern" }))
    await waitFor(() => expect(requests.some(({ method }) => method === "PUT")).toBe(true))
    const { url, body } = requests.find(({ method }) => method === "PUT")!
    expect(url.pathname).toEndWith("/capacity/u2")
    expect(body).toEqual({ weeklyMinutes: 2310, hourlyCost: 45_00 })
  })
})

test("open invoices show how long they are overdue", async () => {
  const { findByRole, getByText, queryByLabelText } = show({ tab: "receivables" })
  const table = textOf(await findByRole("table", { name: "Offene Rechnungen" }))
  expect(table).toContain("31 Tage")
  expect(getByText("Stand heute, 15.12.2026.")).toBeInTheDocument()
  expect(queryByLabelText("Zeitraum")).toBeNull()
})

describe("profitability", () => {
  test("shows no result where a cost is missing", async () => {
    const { findByRole, getByLabelText, getByText } = show({ tab: "profitability" })
    const rows = within(
      await findByRole("table", { name: "Rentabilität je Mandant" })
    ).getAllByRole("row")
    expect(textOf(rows[1])).toContain("340,00 €")
    expect(textOf(rows[2])).toContain("––")
    expect(textOf(rows[3])).toContain("––")
    expect(getByText(/noch keine internen Kosten hinterlegt/)).toBeInTheDocument()
    expect(getByText(/^Nicht enthalten: /)).toHaveTextContent("für Mandanten ohne Akte")
    await userEvent.selectOptions(getByLabelText("Gliederung"), "case")
    const byCase = await findByRole("table", { name: "Rentabilität je Akte" })
    expect(within(byCase).getByRole("link", { name: "Nordbau" })).toHaveAttribute(
      "href",
      "/cases/k1?tab=billing"
    )
  })
})

test("time shows every case, and the file all of them", async () => {
  answers.cases = {
    cases: Array.from({ length: 25 }, (_, index) => ({
      ...nordbau,
      caseId: `k${index}`,
      title: `Akte ${index}`,
    })),
  }
  const blobs: Blob[] = []
  const createUrl = spyOn(URL, "createObjectURL").mockImplementation((blob) => {
    blobs.push(blob as Blob)
    return "blob:x"
  })
  const { findByRole, getByRole, getByText } = show({ tab: "time" })
  const table = await findByRole("table", { name: "Zeitaufwand je Akte" })
  // With the head and the sum.
  expect(within(table).getAllByRole("row")).toHaveLength(22)
  expect(getByText(/20 von 25 Einträgen/)).toBeInTheDocument()
  expect(textOf(table)).toContain("50 Std.")
  await userEvent.click(getByRole("button", { name: "CSV" }))
  const lines = (await blobs[0].text()).split("\r\n")
  expect(lines).toHaveLength(26)
  expect(lines[1]).toBe("1/26 Akte 0;Anna Schmidt;2;1;0")
  await userEvent.click(getByRole("button", { name: "Alle anzeigen" }))
  expect(within(table).getAllByRole("row")).toHaveLength(27)
  createUrl.mockRestore()
})

test("statistics show a dash for what is unknown", async () => {
  const { findByLabelText, getByRole } = show({ tab: "statistics" })
  const sums = textOf(await findByLabelText("Mandate"))
  expect(sums).toContain("Mittlere Dauer einer Akte–")
  expect(sums).toContain("1 Tag")
  expect(getByRole("list", { name: "Zeit nach Tätigkeit" })).toHaveTextContent("1,5 Std.")
})
