import "@/tests/setup"
import { afterEach, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { ClientDetail } from "@/features/clients/types/client"
import type { Intake } from "@/features/intake/types/intake"
import { renderWithProviders } from "@/tests/render"
import { IntakePanel } from "./intake-panel"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

const submitted: Intake = {
  id: "i1",
  status: "submitted",
  note: "",
  data: {
    type: "person",
    salutation: "Frau",
    firstName: "Anna",
    lastName: "Schmidt",
    companyName: "",
    birthDate: "1985-04-12",
    registerNumber: "",
    taxId: "",
    email: "",
    phone: "",
    street: "",
    postalCode: "",
    city: "",
    country: "",
    area: "labor",
    subject: "Kündigung",
    description: "Mir wurde gekündigt.",
    opponents: "Nordbau GmbH",
    deadlines: "Am 22. Dezember",
    insurance: "",
    emailConsent: false,
  },
  requestedBy: "Julia Meyer",
  createdAt: Date.UTC(2026, 11, 10),
  submittedBy: "Anna Schmidt",
  submittedAt: Date.UTC(2026, 11, 12),
  acceptedBy: "",
  acceptedAt: null,
}

/** Only what the panel reads. */
const client = (more: Partial<ClientDetail> = {}) =>
  ({
    id: "c1",
    status: "prospect",
    portalAccess: [{ id: "a1", email: "x", expiresAt: 0, acceptedAt: null, expired: false }],
    ...more,
  }) as ClientDetail

function serve(intakes: Intake[]) {
  let current = intakes
  const calls: Array<{ method: string; path: string; body: unknown }> = []
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    const method = init?.method ?? "GET"
    if (method === "GET") return Response.json(current)
    const path = new URL(String(input)).pathname
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    if (path.endsWith("/accept")) {
      current = [{ ...submitted, status: "accepted", acceptedBy: "Julia Meyer", acceptedAt: 1 }]
      return Response.json({ caseId: "k1" })
    }
    return Response.json({ ok: true })
  }) as typeof fetch)
  return calls
}

test("is requested once the client can reach the portal", async () => {
  const calls = serve([])
  const without = renderWithProviders(<IntakePanel client={client({ portalAccess: [] })} />)
  expect(await without.findByText(/zuerst zum Portal ein/)).toBeInTheDocument()
  cleanup()
  const view = renderWithProviders(<IntakePanel client={client()} />)
  await userEvent.type(await view.findByLabelText(/Hinweis für den Mandanten/), "Mit Datum")
  await userEvent.click(view.getByRole("button", { name: "Mandatsaufnahme anfordern" }))
  await waitFor(() =>
    expect(calls).toEqual([{ method: "POST", path: "/api/intake/c1", body: { note: "Mit Datum" } }])
  )
})

test("is taken over with a case and warns about deadlines", async () => {
  const calls = serve([submitted])
  const view = renderWithProviders(<IntakePanel client={client()} />)
  expect(await view.findByText("Mir wurde gekündigt.")).toBeInTheDocument()
  expect(view.getByRole("link", { name: "Frist anlegen" })).toHaveAttribute(
    "href",
    "/tasks/new?client=c1&kind=deadline"
  )
  await userEvent.click(view.getByRole("button", { name: "Angaben übernehmen" }))
  expect(await view.findByRole("link", { name: "Akte öffnen" })).toHaveAttribute("href", "/cases/k1")
  expect(calls[0]).toMatchObject({ path: "/api/intake/c1/accept", body: { withCase: true } })
  expect(view.getByText(/Übernommen am/)).toBeInTheDocument()
})

test("is only returned with a reason", async () => {
  const calls = serve([submitted])
  const view = renderWithProviders(<IntakePanel client={client()} />)
  await userEvent.click(await view.findByRole("button", { name: "Zurückgeben" }))
  const dialog = within(await within(document.body).findByRole("dialog"))
  await userEvent.click(dialog.getByRole("button", { name: "Zurückgeben" }))
  expect(await dialog.findByText("Bitte schreiben Sie, was noch fehlt.")).toBeInTheDocument()
  await userEvent.type(dialog.getByLabelText("Was fehlt noch?"), "Adresse")
  await userEvent.click(dialog.getByRole("button", { name: "Zurückgeben" }))
  await waitFor(() =>
    expect(calls).toEqual([
      { method: "POST", path: "/api/intake/c1/return", body: { note: "Adresse" } },
    ])
  )
})
