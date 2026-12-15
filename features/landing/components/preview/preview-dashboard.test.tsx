import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup, render } from "@testing-library/react"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

import { PreviewDashboard } from "./preview-dashboard"

describe("PreviewDashboard", () => {
  test("greets the example user and shows the KPIs", () => {
    const { getByText, getAllByText } = render(<PreviewDashboard />)
    expect(getByText("Guten Morgen, Julia.")).toBeInTheDocument()
    expect(getByText("Aktive Akten")).toBeInTheDocument()
    expect(getAllByText("24").length).toBeGreaterThan(0)
    expect(getByText("Offene Aufgaben")).toBeInTheDocument()
    expect(getByText("Anstehende Fristen")).toBeInTheDocument()
  })

  test("lists the example cases", () => {
    const { getByText, getAllByText } = render(<PreviewDashboard />)
    expect(getByText("Müller ./. Schmidt")).toBeInTheDocument()
    expect(getByText("Weber – Vertragsprüfung")).toBeInTheDocument()
    expect(getByText("Hoffmann – Arbeitsrecht")).toBeInTheDocument()
  })

  test("shows today's appointments", () => {
    const { getByText, getAllByText } = render(<PreviewDashboard />)
    expect(getByText("Besprechung mit Frau Müller")).toBeInTheDocument()
    expect(getByText("Schriftsatz einreichen")).toBeInTheDocument()
  })

  test("includes the workspace sidebar navigation", () => {
    const { getByLabelText } = render(<PreviewDashboard />)
    expect(getByLabelText("Vorschau-Navigation")).toBeInTheDocument()
  })
})
