import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { renderWithProviders } from "@/tests/render"
import { Dashboard } from "./dashboard"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

const renderDashboard = () =>
  renderWithProviders(
    <Dashboard
      user={{ name: "Julia Meyer", email: "julia@advoc8.test" }}
      workspace={{ name: "Kanzlei Westend", role: "owner" }}
      greeting="Guten Morgen"
      date="Montag, 14. Dezember"
    />
  )

describe("Dashboard", () => {
  test("greets the user in their Kanzlei", () => {
    const { getByRole, getByText } = renderDashboard()
    expect(getByRole("heading", { level: 1 })).toHaveTextContent("Guten Morgen, Julia Meyer.")
    expect(getByText("Kanzlei Westend")).toBeInTheDocument()
    expect(getByText("Inhaber")).toBeInTheDocument()
    expect(getByText("Noch keine Akten.")).toBeInTheDocument()
  })

  test.each([
    ["Akten", "Noch keine Akten."],
    ["Mandanten", "Noch keine Mandanten."],
    ["Kalender", "Keine Termine oder Fristen für heute."],
    ["Dokumente", "Noch keine Dokumente."],
  ])("switches to %s", async (section, content) => {
    const user = userEvent.setup()
    const { getByRole, getByText, queryByText } = renderDashboard()
    await user.click(getByRole("button", { name: section }))
    expect(getByRole("heading", { level: 1 })).toHaveTextContent(`${section}.`)
    expect(getByText(content)).toBeInTheDocument()
    expect(queryByText("Aktive Akten")).not.toBeInTheDocument()
  })

  test("offers the user menu and no second logout", () => {
    const { getByRole, queryByText } = renderDashboard()
    expect(getByRole("button", { name: "Benutzermenü" })).toHaveTextContent("JM")
    expect(queryByText("Abmelden")).not.toBeInTheDocument()
  })
})
