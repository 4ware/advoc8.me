import "@/tests/setup"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { renderWithProviders } from "@/tests/render"
import { Profile } from "./profile"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">> | undefined
afterEach(() => fetchSpy?.mockRestore())

function respondWith(body: object, status = 200) {
  const requests: Array<{ path: string; body: Record<string, unknown> }> = []
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit
  ) => {
    requests.push({
      path: new URL(String(input)).pathname,
      body: JSON.parse(String(init?.body ?? "{}")),
    })
    return Response.json(body, { status })
  }) as typeof fetch)
  return requests
}

const user = { name: "Julia Meyer", email: "julia@advoc8.test" }

function renderProfile() {
  const view = renderWithProviders(<Profile user={user} />)
  const section = (name: string) => within(view.getByRole("region", { name }))
  return { ...view, section, actor: userEvent.setup() }
}

describe("Profile", () => {
  test("saves the name and refreshes the page", async () => {
    const requests = respondWith({ status: true })
    const { section, actor, router } = renderProfile()
    const input = section("Name").getByLabelText("Ihr Name")
    expect(input).toHaveValue("Julia Meyer")
    await actor.clear(input)
    await actor.type(input, "Julia Weber")
    await actor.click(section("Name").getByRole("button", { name: "Name speichern" }))

    expect(await section("Name").findByRole("status")).toHaveTextContent("gespeichert")
    expect(requests).toEqual([{ path: "/api/auth/update-user", body: { name: "Julia Weber" } }])
    expect(router.refresh).toHaveBeenCalled()
  })

  test("requests an email change, but not to the same address", async () => {
    const requests = respondWith({ status: true })
    const { section, actor } = renderProfile()
    const email = section("E-Mail-Adresse")
    const input = email.getByLabelText("Neue E-Mail-Adresse")
    const submit = email.getByRole("button", { name: "E-Mail-Adresse ändern" })

    await actor.type(input, "Julia@advoc8.test")
    await actor.click(submit)
    expect(await email.findByText("Das ist bereits Ihre E-Mail-Adresse.")).toBeInTheDocument()
    expect(requests).toHaveLength(0)

    await actor.clear(input)
    await actor.type(input, "neu@advoc8.test")
    await actor.click(submit)
    expect(await email.findByRole("status")).toHaveTextContent("Link an julia@advoc8.test")
    expect(requests[0]).toMatchObject({
      path: "/api/auth/change-email",
      body: { newEmail: "neu@advoc8.test" },
    })
  })

  async function changePassword({ section, actor }: ReturnType<typeof renderProfile>, repeat: string) {
    const password = section("Passwort")
    const field = (label: string) => password.getByLabelText(label, { selector: "input" })
    await actor.type(field("Aktuelles Passwort"), "altes-passwort")
    await actor.type(field("Neues Passwort"), "neues-passwort")
    await actor.type(field("Passwort wiederholen"), repeat)
    await actor.click(password.getByRole("button", { name: "Passwort ändern" }))
    return { password, field }
  }

  test("changes the password and empties the fields", async () => {
    const requests = respondWith({ token: "t", user: {} })
    const { password, field } = await changePassword(renderProfile(), "neues-passwort")
    expect(await password.findByRole("status")).toHaveTextContent("Passwort wurde geändert")
    expect(requests[0].body).toEqual({
      currentPassword: "altes-passwort",
      newPassword: "neues-passwort",
      revokeOtherSessions: true,
    })
    expect(field("Aktuelles Passwort")).toHaveValue("")
  })

  test("explains a mismatch and a wrong current password", async () => {
    const requests = respondWith({ code: "INVALID_PASSWORD" }, 400)
    const view = renderProfile()
    const { password, field } = await changePassword(view, "anderes")
    expect(
      await password.findByText("Die Passwörter stimmen nicht überein.")
    ).toBeInTheDocument()
    expect(requests).toHaveLength(0)

    await view.actor.clear(field("Passwort wiederholen"))
    await view.actor.type(field("Passwort wiederholen"), "neues-passwort")
    await view.actor.click(password.getByRole("button", { name: "Passwort ändern" }))
    expect(await password.findByText("Das aktuelle Passwort ist falsch.")).toBeInTheDocument()
  })
})

describe("UserMenu", () => {
  async function openMenu() {
    const view = renderProfile()
    await view.actor.click(view.getByRole("button", { name: "Benutzermenü" }))
    return { ...view, menu: within(await within(document.body).findByRole("menu")) }
  }

  test("shows the user and links to the profile", async () => {
    const { menu } = await openMenu()
    expect(menu.getByText("julia@advoc8.test")).toBeInTheDocument()
    expect(menu.getByRole("menuitem", { name: "Profil" })).toHaveAttribute("href", "/profile")
  })

  test("logs out", async () => {
    const requests = respondWith({ success: true })
    const { menu, actor, router } = await openMenu()
    await actor.click(menu.getByRole("menuitem", { name: "Abmelden" }))
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"))
    expect(requests[0].path).toBe("/api/auth/sign-out")
  })

  test("says when logging out failed", async () => {
    respondWith({}, 500)
    const { menu, actor, router } = await openMenu()
    await actor.click(menu.getByRole("menuitem", { name: "Abmelden" }))
    expect(await menu.findByRole("alert")).toHaveTextContent("Abmelden fehlgeschlagen.")
    expect(router.replace).not.toHaveBeenCalled()
  })
})
