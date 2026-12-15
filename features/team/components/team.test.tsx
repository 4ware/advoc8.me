import "@/tests/setup"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { Team as TeamData } from "@/features/team/types/team"
import { renderWithProviders } from "@/tests/render"
import { Invitation } from "./invitation"
import { Team } from "./team"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

const data: TeamData = {
  members: [
    { id: "m1", name: "Julia Meyer", email: "julia@advoc8.test", position: "lawyer", isOwner: true, isAdmin: false, isSelf: false },
    { id: "m2", name: "Lukas Weber", email: "lukas@advoc8.test", position: "trainee", isOwner: false, isAdmin: false, isSelf: false },
    { id: "m3", name: "Anna Vogt", email: "anna@advoc8.test", position: "employee", isOwner: false, isAdmin: true, isSelf: true },
  ],
  invitations: [
    { id: "i1", email: "neu@advoc8.test", position: "lawyer", isAdmin: false, expiresAt: Date.UTC(2026, 11, 22, 12), expired: false },
  ],
}

/** Answers reads with the team and records every change. */
function serve(error?: { code: string }) {
  const changes: Array<{ method: string; path: string; body?: unknown }> = []
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    const method = init?.method ?? "GET"
    if (method === "GET") return Response.json(data)
    changes.push({
      method,
      path: new URL(String(input)).pathname,
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    })
    return error ? Response.json(error, { status: 409 }) : Response.json({ ok: true })
  }) as typeof fetch)
  return changes
}

const body = () => within(document.body)

async function renderTeam() {
  const view = renderWithProviders(<Team />)
  await view.findByText("Julia Meyer")
  return { ...view, actor: userEvent.setup() }
}

async function choose(actor: ReturnType<typeof userEvent.setup>, name: string, action: string) {
  await actor.click(body().getByRole("button", { name: `Aktionen für ${name}` }))
  await actor.click(await body().findByRole("menuitem", { name: action }))
  return within(await body().findByRole("dialog"))
}

describe("Team", () => {
  test("lists members and invitations, the owner without actions", async () => {
    serve()
    const { getByRole, getByText, queryByRole } = await renderTeam()
    const members = within(getByRole("region", { name: "Mitglieder" }))
    expect(members.getAllByRole("listitem")).toHaveLength(3)
    expect(members.getByText("Referendar")).toBeInTheDocument()
    expect(getByText(/gültig bis 22\.12\.2026/)).toBeInTheDocument()
    expect(queryByRole("button", { name: "Aktionen für Julia Meyer" })).not.toBeInTheDocument()
  })

  test("invites a member", async () => {
    const changes = serve()
    const { getByRole, findByText, actor } = await renderTeam()
    await actor.click(getByRole("button", { name: "Mitglied einladen" }))
    const dialog = within(await body().findByRole("dialog"))

    await actor.click(dialog.getByRole("button", { name: "Einladung senden" }))
    expect(await dialog.findByText(/gültige E-Mail-Adresse/)).toBeInTheDocument()
    expect(changes).toHaveLength(0)

    await actor.type(dialog.getByLabelText("E-Mail-Adresse"), "max@advoc8.test")
    await actor.selectOptions(dialog.getByLabelText("Position"), "Mitarbeiter")
    await actor.click(dialog.getByRole("checkbox", { name: "Admin" }))
    await actor.click(dialog.getByRole("button", { name: "Einladung senden" }))
    expect(await findByText(/Einladung an max@advoc8.test geschickt/)).toBeInTheDocument()
    expect(changes).toEqual([
      {
        method: "POST",
        path: "/api/team/invitations",
        body: { email: "max@advoc8.test", position: "employee", isAdmin: true },
      },
    ])
  })

  test("explains why an invitation failed", async () => {
    serve({ code: "ALREADY_INVITED" })
    const { getByRole, actor } = await renderTeam()
    await actor.click(getByRole("button", { name: "Mitglied einladen" }))
    const dialog = within(await body().findByRole("dialog"))
    await actor.type(dialog.getByLabelText("E-Mail-Adresse"), "neu@advoc8.test")
    await actor.click(dialog.getByRole("button", { name: "Einladung senden" }))
    expect(await dialog.findByText("Diese Person ist bereits eingeladen.")).toBeInTheDocument()
  })

  test("edits a member", async () => {
    const changes = serve()
    const { actor } = await renderTeam()
    const dialog = await choose(actor, "Lukas Weber", "Bearbeiten")
    expect(dialog.getByLabelText("Position")).toHaveValue("trainee")
    await actor.selectOptions(dialog.getByLabelText("Position"), "Anwalt")
    await actor.click(dialog.getByRole("checkbox", { name: "Admin" }))
    await actor.click(dialog.getByRole("button", { name: "Speichern" }))
    await waitFor(() => expect(body().queryByRole("dialog")).not.toBeInTheDocument())
    expect(changes).toEqual([
      { method: "PATCH", path: "/api/team/members/m2", body: { position: "lawyer", isAdmin: true } },
    ])
  })

  test("offers no admin switch or removal for the own account", async () => {
    serve()
    const { getByRole, actor } = await renderTeam()
    await actor.click(getByRole("button", { name: "Aktionen für Anna Vogt" }))
    expect(body().queryByRole("menuitem", { name: "Entfernen" })).not.toBeInTheDocument()
    await actor.click(body().getByRole("menuitem", { name: "Bearbeiten" }))
    const dialog = within(await body().findByRole("dialog"))
    expect(dialog.queryByRole("checkbox")).not.toBeInTheDocument()
  })

  test("removes a member only after asking", async () => {
    const changes = serve()
    const { actor } = await renderTeam()
    const dialog = await choose(actor, "Lukas Weber", "Entfernen")
    expect(changes).toHaveLength(0)
    await actor.click(dialog.getByRole("button", { name: "Entfernen" }))
    await waitFor(() =>
      expect(changes).toEqual([
        { method: "DELETE", path: "/api/team/members/m2", body: undefined },
      ])
    )
  })

  test("sends an invitation again and withdraws it", async () => {
    const changes = serve()
    const { getByRole, actor } = await renderTeam()
    await actor.click(getByRole("button", { name: "Einladung an neu@advoc8.test erneut senden" }))
    await waitFor(() => expect(changes).toHaveLength(1))
    await actor.click(getByRole("button", { name: "Einladung an neu@advoc8.test zurückziehen" }))
    await waitFor(() => expect(changes).toHaveLength(2))
    expect(changes.map(({ method, path }) => `${method} ${path}`)).toEqual([
      "POST /api/team/invitations/i1/resend",
      "DELETE /api/team/invitations/i1",
    ])
  })
})

describe("Invitation", () => {
  const invitation = {
    id: "i1",
    email: "lukas@advoc8.test",
    position: "trainee" as const,
    organizationName: "Kanzlei Westend",
    inviterName: "Julia Meyer",
    account: "none" as const,
  }

  test("creates the account and logs in", async () => {
    const changes = serve()
    const actor = userEvent.setup()
    const view = renderWithProviders(<Invitation invitation={invitation} token="t1" />)
    expect(view.getByText("Kanzlei Westend")).toBeInTheDocument()
    await actor.type(view.getByLabelText("Ihr Name"), "Lukas Weber")
    await actor.type(view.getByLabelText("Passwort", { selector: "input" }), "sicheres-passwort")
    await actor.type(
      view.getByLabelText("Passwort wiederholen", { selector: "input" }),
      "sicheres-passwort"
    )
    await actor.click(view.getByRole("button", { name: "Konto anlegen und beitreten" }))
    await waitFor(() => expect(view.router.replace).toHaveBeenCalledWith("/dashboard"))
    expect(changes.map(({ path }) => path)).toEqual([
      "/api/auth/sign-up/email",
      "/api/auth/sign-in/email",
    ])
    expect(changes[0].body).toMatchObject({
      email: "lukas@advoc8.test",
      invitationId: "i1",
      invitationToken: "t1",
    })
  })

  test.each([
    [null, undefined, "Einladung nicht gefunden."],
    [invitation, "andere@advoc8.test", /Sie sind als andere@advoc8.test angemeldet/],
    [{ ...invitation, account: "in-organization" as const }, undefined, /gehört bereits zu einer Kanzlei/],
    [{ ...invitation, account: "available" as const }, undefined, /Sie haben bereits ein Konto/],
    [{ ...invitation, account: "available" as const }, "Lukas@advoc8.test", "Einladung annehmen"],
  ])("handles other situations (%#)", (details, currentEmail, text) => {
    const view = renderWithProviders(
      <Invitation invitation={details} token="t1" currentEmail={currentEmail} />
    )
    expect(view.getByText(text)).toBeInTheDocument()
    expect(view.queryByLabelText("Ihr Name")).not.toBeInTheDocument()
  })
})
