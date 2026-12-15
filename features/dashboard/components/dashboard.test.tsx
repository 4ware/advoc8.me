import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup } from "@testing-library/react"
import { renderWithProviders } from "@/tests/render"
import type { DashboardSection } from "@/features/dashboard/types/dashboard"
import { Dashboard } from "./dashboard"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

const renderDashboard = (section?: DashboardSection, canManageTeam = false) =>
  renderWithProviders(
    <Dashboard
      user={{ name: "Julia Meyer", email: "julia@advoc8.test" }}
      workspace={{ id: "o1", name: "Kanzlei Westend", role: "owner", canManageTeam }}
      section={section}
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
    ["cases", "Akten", "Noch keine Akten."],
    ["calendar", "Kalender", "Keine Termine oder Fristen für heute."],
    ["documents", "Dokumente", "Noch keine Dokumente."],
  ] as const)("shows the section %s", (section, label, content) => {
    const { getByRole, getByText, queryByText } = renderDashboard(section)
    expect(getByRole("heading", { level: 1 })).toHaveTextContent(`${label}.`)
    expect(getByText(content)).toBeInTheDocument()
    expect(queryByText("Aktive Akten")).not.toBeInTheDocument()
    const link = getByRole("link", { name: label })
    expect(link).toHaveAttribute("href", `/dashboard?section=${section}`)
    expect(link).toHaveAttribute("aria-current", "page")
  })

  test("links to the clients", () => {
    expect(renderDashboard().getByRole("link", { name: "Mandanten" })).toHaveAttribute(
      "href",
      "/clients"
    )
  })

  test("links to the team only for those who manage it", () => {
    expect(renderDashboard().queryByRole("link", { name: "Team" })).not.toBeInTheDocument()
    cleanup()
    expect(renderDashboard("overview", true).getByRole("link", { name: "Team" })).toHaveAttribute(
      "href",
      "/team"
    )
  })

  test("offers the user menu and no second logout", () => {
    const { getByRole, queryByText } = renderDashboard()
    expect(getByRole("button", { name: "Benutzermenü" })).toHaveTextContent("JM")
    expect(queryByText("Abmelden")).not.toBeInTheDocument()
  })
})
