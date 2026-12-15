import "@/tests/setup"
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup } from "@testing-library/react"
import { renderWithProviders } from "@/tests/render"
import { emptyTask } from "@/features/tasks/types/task"
import { Dashboard } from "./dashboard"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

const summary = { openTasks: 4, overdueTasks: 1, upcomingDeadlines: 3, today: [] as object[] }
let answer: () => Response
let cases: object
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">>
beforeEach(() => {
  answer = () => Response.json(summary)
  cases = { openCases: 0, recent: [] }
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL
  ) => {
    const isCases = String(input instanceof Request ? input.url : input).includes("/cases/")
    const response = answer()
    return isCases && response.ok ? Response.json(cases) : response
  }) as never)
})
afterEach(() => fetchSpy.mockRestore())

const renderDashboard = (canManageTeam = false) =>
  renderWithProviders(
    <Dashboard
      user={{ name: "Julia Meyer", email: "julia@advoc8.test" }}
      workspace={{ id: "o1", name: "Kanzlei Westend", role: "owner", canManageTeam }}
      greeting="Guten Morgen"
      date="Montag, 14. Dezember"
    />
  )

describe("Dashboard", () => {
  test("greets the user in their Kanzlei", async () => {
    const { findByText, getByRole, getByText } = renderDashboard()
    expect(getByRole("heading", { level: 1 })).toHaveTextContent("Guten Morgen, Julia Meyer.")
    expect(getByText("Kanzlei Westend")).toBeInTheDocument()
    expect(getByText("Inhaber")).toBeInTheDocument()
    expect(await findByText("Noch keine Akten.")).toBeInTheDocument()
  })

  test("shows running cases and the ones used last", async () => {
    cases = {
      openCases: 7,
      recent: [
        {
          id: "k1",
          reference: "12/26",
          title: "Schmidt ./. Nordbau",
          area: "labor",
          status: "open",
          clientId: "c1",
          clientName: "Anna Schmidt",
          responsible: null,
          opponents: [],
          nextTask: null,
          updatedAt: Date.now(),
        },
      ],
    }
    const { findByRole, getByText } = renderDashboard()
    expect(await findByRole("link", { name: "Schmidt ./. Nordbau" })).toHaveAttribute(
      "href",
      "/cases/k1"
    )
    expect(getByText("7")).toBeInTheDocument()
    expect(getByText("Keine Wiedervorlage eingetragen")).toBeInTheDocument()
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
    const { findAllByText, getAllByRole, queryByText } = renderDashboard()
    expect(await findAllByText("Nicht verfügbar")).toHaveLength(3)
    expect(getAllByRole("alert")).toHaveLength(2)
    expect(queryByText("Noch keine Akten.")).not.toBeInTheDocument()
    expect(queryByText("Keine Termine oder Fristen für heute.")).not.toBeInTheDocument()
    expect(queryByText("Nichts überfällig")).not.toBeInTheDocument()
  })

  test.each([
    ["Akten", "/cases"],
    ["Mandanten", "/clients"],
    ["Fristen und Aufgaben", "/tasks"],
    ["Kalender", "/calendar"],
    ["Dokumente", "/documents"],
  ])("links to %s", (name, href) => {
    expect(renderDashboard().getByRole("link", { name })).toHaveAttribute("href", href)
  })

  test("links to the team only for those who manage it", () => {
    expect(renderDashboard().queryByRole("link", { name: "Team" })).not.toBeInTheDocument()
    cleanup()
    expect(renderDashboard(true).getByRole("link", { name: "Team" })).toHaveAttribute(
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
