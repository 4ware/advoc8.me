import "@/tests/setup"
import { afterEach, expect, spyOn, test } from "bun:test"
import { cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { renderWithProviders } from "@/tests/render"
import { OrganizationView } from "./organization-view"

afterEach(cleanup)
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

const sent: Array<{ path: string; body: unknown }> = []
function serve() {
  sent.length = 0
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    const path = String(input instanceof Request ? input.url : input).split("/api/")[1]
    if (init?.method && init.method !== "GET") {
      sent.push({ path: path.replace(/\/$/, ""), body: JSON.parse(String(init.body)) })
      return Response.json({ ok: true })
    }
    return Response.json(
      path.startsWith("billing/rates")
        ? { lawyer: 250_00, employee: null, trainee: null }
        : { settings: null, canManage: true }
    )
  }) as never)
}

test("changes the name and the usual rates", async () => {
  serve()
  const view = renderWithProviders(<OrganizationView name="Kanzlei Westend" canManage />)
  const user = userEvent.setup()
  await user.clear(view.getByLabelText("Kanzleiname"))
  await user.click(view.getByRole("button", { name: "Namen speichern" }))
  expect(await view.findByText("Bitte geben Sie den Kanzleinamen ein.")).toBeInTheDocument()
  await user.type(view.getByLabelText("Kanzleiname"), "Kanzlei Nord")
  await user.click(view.getByRole("button", { name: "Namen speichern" }))
  expect(await view.findByText("Der Name ist gespeichert.")).toBeInTheDocument()

  expect(await view.findByLabelText("Anwalt in €")).toHaveValue("250,00")
  await user.type(view.getByLabelText("Referendar in €"), "110,50")
  await user.click(view.getByRole("button", { name: "Stundensätze speichern" }))
  expect(await view.findByText("Die Stundensätze sind gespeichert.")).toBeInTheDocument()
  expect(sent).toEqual([
    { path: "organization", body: { name: "Kanzlei Nord" } },
    { path: "billing/rates", body: { lawyer: 250_00, employee: null, trainee: 110_50 } },
  ])
  expect(await view.findByLabelText("IBAN")).toBeInTheDocument()
})

test("is closed to those who don't manage the Kanzlei", () => {
  serve()
  const view = renderWithProviders(<OrganizationView name="Kanzlei Westend" canManage={false} />)
  expect(view.getByText(/^Nur Inhaber und Administration/)).toBeInTheDocument()
  expect(view.queryByLabelText("Kanzleiname")).not.toBeInTheDocument()
})
