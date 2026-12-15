import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup, render } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

import { PreviewDashboard } from "./preview-dashboard"

describe("PreviewDashboard", () => {
  test("greets the example user and shows the KPIs", () => {
    const { getByRole, getByText, getAllByText } = render(<PreviewDashboard />)
    expect(getByRole("heading", { name: /^Guten Morgen, Julia/ })).toBeInTheDocument()
    expect(getByText("Aktive Akten")).toBeInTheDocument()
    expect(getAllByText("24").length).toBeGreaterThan(0)
    expect(getByText("Offene Aufgaben")).toBeInTheDocument()
    expect(getByText("Anstehende Fristen")).toBeInTheDocument()
  })

  test("lists the example cases", () => {
    const { getByText } = render(<PreviewDashboard />)
    expect(getByText("Müller ./. Schmidt")).toBeInTheDocument()
    expect(getByText("Weber – Vertragsprüfung")).toBeInTheDocument()
    expect(getByText("Hoffmann – Arbeitsrecht")).toBeInTheDocument()
  })

  test("shows today's appointments", () => {
    const { getByText } = render(<PreviewDashboard />)
    expect(getByText("Besprechung mit Frau Müller")).toBeInTheDocument()
    expect(getByText("Schriftsatz einreichen")).toBeInTheDocument()
  })

  test("includes the workspace sidebar navigation", () => {
    const { getByLabelText } = render(<PreviewDashboard />)
    expect(getByLabelText("Vorschau-Navigation")).toBeInTheDocument()
  })

  test.each([
    ["Akten", "Weber – Vertragsprüfung"],
    ["Mandanten", "Anna Müller"],
    ["Kalender", "Schriftsatz einreichen"],
    ["Dokumente", "Vertragsentwurf – Weber.pdf"],
  ])("switches to %s from the sidebar", async (section, content) => {
    const user = userEvent.setup()
    const { getByRole, getByText, queryByText } = render(<PreviewDashboard />)
    const button = getByRole("button", { name: section })

    await user.click(button)

    expect(button).toHaveAttribute("aria-pressed", "true")
    expect(getByRole("heading", { name: new RegExp(`^${section}`) })).toBeInTheDocument()
    expect(getByText(content)).toBeInTheDocument()
    expect(queryByText("Aktive Akten")).not.toBeInTheDocument()
  })
})
