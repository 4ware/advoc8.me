import "@/tests/setup"
import { afterEach, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { Version } from "@/features/versions/types/version"
import { renderWithProviders } from "@/tests/render"
import { VersionList } from "./version-list"
import { Versions } from "./versions"

afterEach(cleanup)
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

const version = (more: Partial<Version> = {}): Version => ({
  id: 9,
  entity: "client",
  entityId: "c1",
  number: 2,
  title: "Anna Schmidt",
  action: "updated",
  userName: "Julia Meyer",
  createdAt: Date.UTC(2026, 11, 15, 9),
  isDeleted: false,
  changes: [
    { field: "city", before: "Berlin", after: "Bonn" },
    { field: "phone", before: null, after: "0228 1" },
  ],
  ...more,
})

function serve(answer: (query: URLSearchParams) => Response | object) {
  const queries: string[] = []
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (input: RequestInfo | URL) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    queries.push(url.search)
    const result = answer(url.searchParams)
    return result instanceof Response ? result : Response.json(result)
  }) as never)
  return queries
}

test("shows action, person, time and the values before and after", async () => {
  const queries = serve(() => ({ versions: [version()], hasMore: false }))
  const view = renderWithProviders(<VersionList entity="client" entityId="c1" />)
  expect(await view.findByText("Version 2: Geändert")).toBeInTheDocument()
  expect(view.getByText(/Julia Meyer · 15\.12\.2026, 10:00/)).toBeInTheDocument()
  expect(view.getByRole("row", { name: "Ort Berlin Bonn" })).toBeInTheDocument()
  expect(view.getByRole("row", { name: "Telefon Leer 0228 1" })).toBeInTheDocument()
  // The record itself is already on the page.
  expect(view.queryByRole("link")).not.toBeInTheDocument()
  expect(queries).toEqual(["?entity=client&entityId=c1"])
})

test("lists all records, links those that exist and filters", async () => {
  const queries = serve(() => ({
    versions: [
      version(),
      version({
        id: 8,
        entity: "document",
        entityId: "d1",
        title: "Klage",
        action: "deleted",
        isDeleted: true,
        changes: [{ field: "title", before: "Klage", after: null }],
      }),
    ],
    hasMore: false,
  }))
  const view = renderWithProviders(<Versions />)
  expect(await view.findByRole("link", { name: "Anna Schmidt" })).toHaveAttribute("href", "/clients/c1")
  expect(view.queryByRole("link", { name: "Klage" })).not.toBeInTheDocument()
  const [, deleted] = within(view.getByRole("list", { name: "Änderungen" })).getAllByRole("listitem")
  expect(deleted).toHaveTextContent("Dokument Klage · Version 2: Gelöscht")
  expect(deleted).not.toHaveTextContent("Nachher")

  const user = userEvent.setup()
  await user.selectOptions(view.getByLabelText("Nach Bereich filtern"), "Dokument")
  await user.selectOptions(view.getByLabelText("Nach Aktion filtern"), "Gelöscht")
  await waitFor(() => expect(queries.at(-1)).toBe("?entity=document&action=deleted"))
})

test("loads older versions", async () => {
  serve((query) =>
    query.get("before") === "9"
      ? { versions: [version({ id: 3, number: 1, action: "created" })], hasMore: false }
      : { versions: [version()], hasMore: true }
  )
  const view = renderWithProviders(<VersionList entity="client" entityId="c1" />)
  await userEvent.click(await view.findByRole("button", { name: "Ältere Änderungen laden" }))
  expect(await view.findByText("Version 1: Angelegt")).toBeInTheDocument()
  expect(view.getByText("Version 2: Geändert")).toBeInTheDocument()
  expect(view.queryByRole("button")).not.toBeInTheDocument()
})

test("says so when there is nothing or loading failed", async () => {
  serve(() => ({ versions: [], hasMore: false }))
  const view = renderWithProviders(<VersionList entity="task" entityId="t1" />)
  expect(await view.findByText("Noch keine Änderungen aufgezeichnet.")).toBeInTheDocument()
  cleanup()
  fetchSpy?.mockRestore()
  serve(() => Response.json({ code: "FORBIDDEN" }, { status: 403 }))
  const failed = renderWithProviders(<VersionList entity="task" entityId="t1" />)
  expect(await failed.findByText("Dafür fehlt Ihnen die Berechtigung.")).toBeInTheDocument()
  expect(failed.queryByText(/Noch keine/)).not.toBeInTheDocument()
})
