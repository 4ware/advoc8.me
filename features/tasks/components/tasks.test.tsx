import "@/tests/setup"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { getToday } from "@/features/clients/lib/retention"
import { emptyTask, type Task } from "@/features/tasks/types/task"
import { addDays } from "@/lib/day"
import { renderWithProviders } from "@/tests/render"
import { Calendar } from "./calendar"
import { NewTask } from "./new-task"
import { TaskView } from "./task-view"
import { Tasks } from "./tasks"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

const today = getToday()
const item = (more: Partial<Task> = {}): Task => ({
  ...emptyTask,
  id: "t1",
  title: "Berufung einlegen",
  kind: "deadline",
  dueOn: addDays(today, 20),
  reminderOn: addDays(today, 13),
  assigneeUserId: "u1",
  assignee: "Julia Meyer",
  clientName: null,
  caseReference: null,
  status: "open",
  createdBy: "Julia Meyer",
  verifiedBy: "",
  verifiedAt: null,
  closedBy: "",
  closedAt: null,
  closingNote: "",
  ...more,
})

type Call = { method: string; path: string; search: string; body?: Record<string, unknown> }

/** Answers requests by path; anything else is an empty success. */
function serve(answers: Record<string, unknown>) {
  const calls: Call[] = []
  const colleagues = [
    { userId: "u1", name: "Julia Meyer" },
    { userId: "u2", name: "Lukas Weber" },
  ]
  const all: Record<string, unknown> = { "/api/clients/colleagues": colleagues, ...answers }
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    const url = new URL(input instanceof Request ? input.url : String(input), "http://localhost")
    const path = url.pathname.replace(/\/$/, "")
    const method = init?.method ?? "GET"
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined
    calls.push({ method, path, search: url.search, body })
    if (path === "/api/versions") return Response.json({ versions: [], hasMore: false })
    const answer = all[`${method} ${path}`] ?? all[path] ?? { ok: true }
    return answer instanceof Response ? answer.clone() : Response.json(answer)
  }) as never)
  return calls
}
const list = (...tasks: Task[]) => ({ tasks, total: tasks.length })

describe("list", () => {
  test("starts with the user's own items, grouped by urgency", async () => {
    const calls = serve({
      "/api/tasks": list(
        item({ id: "t0", title: "Zu spät", dueOn: addDays(today, -2) }),
        item({ id: "t2", title: "Akte anlegen", kind: "task", dueOn: today })
      ),
    })
    const view = renderWithProviders(<Tasks view="list" currentUserId="u1" />)
    expect(await view.findByRole("heading", { name: "Überfällig" })).toBeInTheDocument()
    expect(view.getByRole("heading", { name: "Heute" })).toBeInTheDocument()
    expect(calls.find(({ path }) => path === "/api/tasks")?.search).toContain("assignee=u1")
    // Deadlines need a note, so they can't be ticked off in passing.
    expect(view.queryByRole("button", { name: "Zu spät erledigen" })).not.toBeInTheDocument()

    const user = userEvent.setup()
    await user.click(view.getByRole("button", { name: "Akte anlegen erledigen" }))
    await waitFor(() =>
      expect(calls.find(({ method }) => method === "POST")).toMatchObject({
        path: "/api/tasks/t2/close",
        body: { status: "done", note: "" },
      })
    )
    await user.selectOptions(view.getByLabelText("Nach Person filtern"), "Nicht zugewiesen")
    await waitFor(() => expect(calls.at(-1)?.search).toContain("assignee=none"))
  })
})

describe("overviews", () => {
  test("show the load of the team", async () => {
    const numbers = { overdue: 2, today: 0, nextWeek: 1, deadlines: 3, open: 9 }
    serve({ "/api/tasks/team": [{ userId: "u2", name: "Lukas Weber", ...numbers }] })
    const view = renderWithProviders(<Tasks view="team" currentUserId="u1" />)
    expect(await view.findByRole("link", { name: "Lukas Weber" })).toHaveAttribute(
      "href",
      "/tasks?assignee=u2"
    )
    expect(view.getByRole("cell", { name: "9" })).toBeInTheDocument()
  })

  test("list what the control of deadlines has to look at", async () => {
    serve({
      "/api/tasks": list(item({ assignee: null })),
      "/api/tasks/log": [
        {
          id: "l1",
          taskId: "t1",
          title: "Berufung einlegen",
          action: "rescheduled",
          userName: "Lukas Weber",
          detail: "Verlängert",
          createdAt: Date.now(),
        },
      ],
    })
    const view = renderWithProviders(<Tasks view="control" currentUserId="u1" />)
    expect(await view.findByText("Noch nicht geprüft (1)")).toBeInTheDocument()
    expect(view.getByText("Ohne zuständige Person (1)")).toBeInTheDocument()
    expect(view.getByText("Keine Frist ist überfällig.")).toBeInTheDocument()
    expect(await view.findByText("Verlängert")).toBeInTheDocument()
  })

  test("never claim that nothing is late when loading failed", async () => {
    serve({ "/api/tasks": Response.json({ code: "FORBIDDEN" }, { status: 403 }) })
    const view = renderWithProviders(<Tasks view="control" currentUserId="u1" />)
    expect(await view.findByText("Dafür fehlt Ihnen die Berechtigung.")).toBeInTheDocument()
    expect(view.queryByText("Keine Frist ist überfällig.")).not.toBeInTheDocument()
  })
})

describe("form", () => {
  const defaults = { kind: "task", clientId: "", caseId: "", dueOn: "", assigneeUserId: "u1" } as const

  test("calculates a deadline and takes it over", async () => {
    const calls = serve({ "POST /api/tasks": { id: "t7" } })
    const view = renderWithProviders(<NewTask defaults={defaults} clientName="" />)
    const user = userEvent.setup()
    await view.findByRole("option", { name: "Julia Meyer" })
    await user.selectOptions(view.getByLabelText("Art"), "Frist")
    await user.click(view.getByRole("button", { name: "Frist berechnen" }))
    expect(view.getByText("Bitte geben Sie das Datum des Ereignisses ein.")).toBeInTheDocument()

    await user.selectOptions(view.getByLabelText("Vorlage"), "Berufung einlegen (§ 517 ZPO)")
    await user.type(view.getByLabelText("Zustellung oder Ereignis am"), "2026-11-12")
    await user.click(view.getByRole("button", { name: "Frist berechnen" }))
    expect(view.getByLabelText("Fristende")).toHaveValue("2026-12-14")
    expect(view.getByLabelText("Vorfrist")).toHaveValue("2026-12-07")
    expect(view.getByText(/kein Werktag \(Samstag\)/)).toBeInTheDocument()

    await user.click(view.getByRole("button", { name: "Eintrag anlegen" }))
    await waitFor(() => expect(view.router.push).toHaveBeenCalledWith("/tasks/t7"))
    expect(calls.find(({ method }) => method === "POST")?.body).toMatchObject({
      kind: "deadline",
      title: "Berufung einlegen",
      legalBasis: "§ 517 ZPO",
      dueOn: "2026-12-14",
      calculation: { eventOn: "2026-11-12", amount: 1, unit: "months", state: "" },
    })
  })

  test("says what is missing", async () => {
    const calls = serve({})
    const view = renderWithProviders(
      <NewTask defaults={{ ...defaults, assigneeUserId: "" }} clientName="" />
    )
    const user = userEvent.setup()
    await user.selectOptions(view.getByLabelText("Art"), "Frist")
    await user.type(view.getByLabelText("Bezeichnung"), "Klage")
    await user.type(view.getByLabelText("Fristende"), "2026-12-14")
    await user.click(view.getByRole("button", { name: "Eintrag anlegen" }))
    expect(await view.findByText("Jede Frist braucht eine zuständige Person.")).toBeInTheDocument()
    expect(view.getByText("Bitte geben Sie eine Vorfrist ein.")).toBeInTheDocument()
    expect(calls.some(({ method }) => method === "POST")).toBe(false)
  })
})

describe("item", () => {
  const log = [
    { id: "l1", action: "created", userName: "Julia Meyer", detail: "", createdAt: Date.now() },
  ]

  test("is verified for the date shown and closed with a note", async () => {
    const task = item()
    const calls = serve({ "/api/tasks/t1": { task, log, canVerify: true } })
    const view = renderWithProviders(<TaskView taskId="t1" />)
    const user = userEvent.setup()
    await user.click(await view.findByRole("button", { name: /bestätigen/ }))
    await waitFor(() =>
      expect(calls.find(({ path }) => path.endsWith("/verify"))?.body).toEqual({
        dueOn: task.dueOn,
      })
    )
    await user.click(view.getByRole("button", { name: "Abschließen" }))
    expect(await view.findByText(/Bitte halten Sie für das Protokoll fest/)).toBeInTheDocument()
    await user.type(view.getByLabelText("Vermerk"), "Per beA eingereicht")
    await user.click(view.getByRole("button", { name: "Abschließen" }))
    await waitFor(() =>
      expect(calls.find(({ path }) => path.endsWith("/close"))?.body).toEqual({
        status: "done",
        note: "Per beA eingereicht",
      })
    )
  })

  test("needs a reason for a new date", async () => {
    const calls = serve({ "/api/tasks/t1": { task: item(), log, canVerify: false } })
    const view = renderWithProviders(<TaskView taskId="t1" />)
    const user = userEvent.setup()
    const dueOn = await view.findByLabelText("Fristende")
    expect(view.queryByRole("button", { name: /bestätigen/ })).not.toBeInTheDocument()
    await user.clear(dueOn)
    await user.type(dueOn, addDays(today, 30))
    await user.click(view.getByRole("button", { name: "Änderungen speichern" }))
    expect(await view.findByText("Bitte begründen Sie das neue Datum.")).toBeInTheDocument()
    await user.type(view.getByLabelText("Grund für das neue Fristende"), "Verlängert")
    await user.click(view.getByRole("button", { name: "Änderungen speichern" }))
    await waitFor(() =>
      expect(calls.find(({ method }) => method === "PATCH")?.body).toMatchObject({
        dueOn: addDays(today, 30),
        changeNote: "Verlängert",
      })
    )
  })

  test("can be reopened but not edited once closed", async () => {
    const task = item({ status: "done", closedBy: "Julia Meyer", closedAt: Date.now() })
    const calls = serve({ "/api/tasks/t1": { task, log, canVerify: false } })
    const view = renderWithProviders(<TaskView taskId="t1" />)
    await userEvent.setup().click(await view.findByRole("button", { name: "Wieder öffnen" }))
    expect(view.queryByRole("button", { name: "Änderungen speichern" })).not.toBeInTheDocument()
    await waitFor(() =>
      expect(calls.some(({ path }) => path === "/api/tasks/t1/reopen")).toBe(true)
    )
  })
})

test("calendar shows entries on their day, and holidays", async () => {
  const calls = serve({
    "/api/tasks": list(
      item({ dueOn: "2026-12-14", kind: "appointment", dueTime: "09:30", title: "Verhandlung" })
    ),
  })
  const view = renderWithProviders(<Calendar month="2026-12" currentUserId="u1" />)
  expect(view.getByRole("heading", { level: 2 })).toHaveTextContent("Dezember 2026")
  const entry = await view.findByRole("link", { name: "09:30 Verhandlung" })
  expect(within(view.getByRole("listitem", { name: "14.12.2026" })).getAllByRole("link")).toContain(
    entry
  )
  expect(view.getByText("1. Weihnachtstag")).toBeInTheDocument()
  expect(calls.find(({ path }) => path === "/api/tasks")?.search).toContain("from=2026-11-30")
  expect(view.getByRole("link", { name: "Nächster Monat" })).toHaveAttribute(
    "href",
    "/calendar?month=2027-01"
  )
})
