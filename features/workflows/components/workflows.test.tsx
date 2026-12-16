import "@/tests/setup"
import { afterEach, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { workflowExamples, type Workflow } from "@/features/workflows/types/workflow"
import { renderWithProviders } from "@/tests/render"
import { WorkflowPanel } from "./workflow-panel"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

const workflow: Workflow = { ...workflowExamples[0], id: "w1", updatedBy: "Julia", runs: 2, lastRunAt: Date.UTC(2026, 11, 14) }

function serve(workflows: Workflow[], canManage = true) {
  const calls: Array<{ method: string; path: string; body: unknown }> = []
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    const { pathname } = new URL(String(input))
    if (pathname === "/api/clients/colleagues") return Response.json([{ userId: "u1", name: "Lukas" }])
    const method = init?.method ?? "GET"
    if (method === "GET") return Response.json({ workflows, canManage })
    calls.push({ method, path: pathname, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    return Response.json(method === "POST" ? { id: "w2" } : { ok: true })
  }) as typeof fetch)
  return calls
}
const findDialog = async (role = "dialog") =>
  within(await within(document.body).findByRole(role))

test("starts from an example and adds a task", async () => {
  const calls = serve([])
  const view = renderWithProviders(<WorkflowPanel />)
  await userEvent.click(await view.findByRole("button", { name: "Neue Akte" }))
  const dialog = await findDialog()
  expect(dialog.getByLabelText("Aufgabe 1")).toHaveValue("Vollmacht einholen")
  await userEvent.click(dialog.getByRole("button", { name: "Aufgabe 3 entfernen" }))
  await userEvent.click(dialog.getByRole("button", { name: "Weitere Aufgabe" }))
  await userEvent.click(dialog.getByRole("button", { name: "Workflow speichern" }))
  expect(await dialog.findByText("Bitte geben Sie eine Bezeichnung ein.")).toBeInTheDocument()
  expect(calls).toEqual([])
  await userEvent.type(dialog.getByLabelText("Aufgabe 3"), "Gebühren klären")
  await userEvent.selectOptions(dialog.getAllByLabelText("Zuständig")[2], "Lukas")
  await userEvent.click(dialog.getByRole("button", { name: "Workflow speichern" }))
  await waitFor(() => expect(calls).toHaveLength(1))
  expect(calls[0]).toMatchObject({
    method: "POST",
    body: {
      name: "Neue Akte",
      trigger: "case-opened",
      steps: [
        { title: "Vollmacht einholen", days: 2 },
        { title: "Eingangsbestätigung an den Mandanten", days: 1 },
        { title: "Gebühren klären", days: 0, kind: "task", assigneeUserId: "u1" },
      ],
    },
  })
})

test("shows what a workflow does and deletes it after asking", async () => {
  const calls = serve([workflow])
  const view = renderWithProviders(<WorkflowPanel />)
  expect(await view.findByText(/\(Gericht und Behörde\)/)).toBeInTheDocument()
  expect(view.getByText("Gerichtspost auf Fristen prüfen, am selben Tag")).toBeInTheDocument()
  expect(view.getByText("2-mal gelaufen, zuletzt am 14.12.2026")).toBeInTheDocument()
  await userEvent.click(view.getByRole("button", { name: "Workflow „Gerichtspost prüfen“ löschen" }))
  await userEvent.click((await findDialog()).getByRole("button", { name: "Löschen" }))
  await waitFor(() => expect(calls).toMatchObject([{ method: "DELETE", path: "/api/workflows/w1" }]))
})

test("members only look", async () => {
  serve([workflow], false)
  const view = renderWithProviders(<WorkflowPanel />)
  expect(await view.findByText("Gerichtspost prüfen")).toBeInTheDocument()
  expect(view.queryByRole("button")).not.toBeInTheDocument()
})
