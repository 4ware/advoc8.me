import "@/tests/setup"
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup } from "@testing-library/react"
import { renderWithProviders } from "@/tests/render"
import { emptyTask } from "@/features/tasks/types/task"
import type { DashboardSection } from "@/features/dashboard/types/dashboard"
import { Dashboard } from "./dashboard"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

const summary = { openTasks: 4, overdueTasks: 1, upcomingDeadlines: 3, today: [] as object[] }
let answer: () => Response
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">>
beforeEach(() => {
  answer = () => Response.json(summary)
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async () => answer()) as never)
})
afterEach(() => fetchSpy.mockRestore())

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

  test("shows the user's numbers and what matters today", async () => {
    const { findByText, getByText } = renderDashboard()
    expect(await findByText("Davon 1 überfällig")).toBeInTheDocument()
    expect(getByText("4")).toBeInTheDocument()
    expect(getByText("3")).toBeInTheDocument()
    expect(getByText("Keine Termine oder Fristen für heute.")).toBeInTheDocument()
    cleanup()

    const task = { ...emptyTask, id: "t1", title: "Klage einreichen", dueOn: "2026-12-14" }
    answer = () =>
      Response.json({ ...summary, today: [{ ...task, status: "open", assignee: "Julia" }] })
    expect(
      await renderDashboard().findByRole("link", { name: "Klage einreichen" })
    ).toHaveAttribute("href", "/tasks/t1")
  })

  test("gives no false all-clear when loading fails", async () => {
    answer = () => Response.json({ code: "FAILED" }, { status: 500 })
    const { findAllByText, getByRole, queryByText } = renderDashboard()
    expect(await findAllByText("Nicht verfügbar")).toHaveLength(2)
    expect(getByRole("alert")).toBeInTheDocument()
    expect(queryByText("Keine Termine oder Fristen für heute.")).not.toBeInTheDocument()
    expect(queryByText("Nichts überfällig")).not.toBeInTheDocument()
  })

  test.each([
    ["Mandanten", "/clients"],
    ["Fristen und Aufgaben", "/tasks"],
    ["Kalender", "/calendar"],
  ])("links to %s", (name, href) => {
    expect(renderDashboard().getByRole("link", { name })).toHaveAttribute("href", href)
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
