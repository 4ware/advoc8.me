import "@/tests/setup"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { renderWithProviders } from "@/tests/render"
import { EmailRequestForm } from "./email-request-form"
import { LoginForm } from "./login-form"
import { ResetPasswordForm } from "./reset-password-form"
import { SignupForm } from "./signup-form"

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

type View = ReturnType<typeof renderWithProviders>
async function fillSignup(view: View, changes: Record<string, string> = {}) {
  const user = userEvent.setup()
  const values = {
    Kanzleiname: "Kanzlei Westend",
    "Ihr Name": "Julia Meyer",
    "E-Mail-Adresse": "julia@advoc8.test",
    Passwort: "sicheres-passwort",
    "Passwort wiederholen": "sicheres-passwort",
    ...changes,
  }
  for (const [label, value] of Object.entries(values)) {
    if (value) await user.type(view.getByLabelText(label, { selector: "input" }), value)
  }
  await user.click(view.getByRole("button", { name: "Kanzlei registrieren" }))
  return user
}

describe("SignupForm", () => {
  test("registers the Kanzlei and asks to confirm the email", async () => {
    const requests = respondWith({ token: null, user: {} })
    const view = renderWithProviders(<SignupForm />)
    const user = await fillSignup(view)

    expect(
      await view.findByRole("heading", { name: "Bitte bestätigen Sie Ihre E-Mail-Adresse." })
    ).toBeInTheDocument()
    expect(requests).toEqual([
      {
        path: "/api/auth/sign-up/email",
        body: {
          organizationName: "Kanzlei Westend",
          name: "Julia Meyer",
          email: "julia@advoc8.test",
          password: "sicheres-passwort",
          callbackURL: "/verify-email",
        },
      },
    ])

    await user.click(view.getByRole("button", { name: "E-Mail erneut senden" }))
    expect(await view.findByRole("status")).toHaveTextContent("neuen Link geschickt")
    expect(requests[1].path).toBe("/api/auth/send-verification-email")
  })

  test.each([
    [{ Kanzleiname: "" }, "Bitte geben Sie den Kanzleinamen ein."],
    [{ "Passwort wiederholen": "anderes-passwort" }, "Die Passwörter stimmen nicht überein."],
  ])("does not submit %o", async (changes, message) => {
    const requests = respondWith({})
    const view = renderWithProviders(<SignupForm />)
    await fillSignup(view, changes)
    expect(await view.findByText(message)).toBeInTheDocument()
    expect(requests).toHaveLength(0)
  })

  test("shows a password as plain text on demand", async () => {
    const user = userEvent.setup()
    const { getByLabelText, getByRole } = renderWithProviders(<SignupForm />)
    const input = getByLabelText("Passwort", { selector: "input" })
    expect(input).toHaveAttribute("type", "password")
    await user.click(getByRole("button", { name: "Passwort: Eingabe anzeigen" }))
    expect(input).toHaveAttribute("type", "text")
    await user.click(getByRole("button", { name: "Passwort: Eingabe verbergen" }))
    expect(input).toHaveAttribute("type", "password")
  })
})

describe("LoginForm", () => {
  async function login(view: View) {
    const user = userEvent.setup()
    await user.type(view.getByLabelText("E-Mail-Adresse"), "julia@advoc8.test")
    await user.type(view.getByLabelText("Passwort", { selector: "input" }), "sicheres-passwort")
    await user.click(view.getByRole("button", { name: "Anmelden" }))
  }

  test("opens the dashboard", async () => {
    respondWith({ token: "t", user: {} })
    const view = renderWithProviders(<LoginForm />)
    await login(view)
    expect(view.router.replace).toHaveBeenCalledWith("/dashboard")
  })

  test("explains wrong credentials", async () => {
    respondWith({ code: "INVALID_EMAIL_OR_PASSWORD" }, 401)
    const view = renderWithProviders(<LoginForm />)
    await login(view)
    expect(await view.findByRole("alert")).toHaveTextContent(
      "E-Mail-Adresse oder Passwort ist falsch."
    )
    expect(view.router.replace).not.toHaveBeenCalled()
  })

  test("shows a notice", () => {
    const { getByRole } = renderWithProviders(<LoginForm notice="Ihr Passwort wurde geändert." />)
    expect(getByRole("status")).toHaveTextContent("Ihr Passwort wurde geändert.")
  })
})

describe("EmailRequestForm", () => {
  test.each([
    ["reset-password", "/api/auth/request-password-reset"],
    ["verify-email", "/api/auth/send-verification-email"],
  ] as const)("requests a %s link", async (purpose, path) => {
    const requests = respondWith({ status: true })
    const user = userEvent.setup()
    const view = renderWithProviders(<EmailRequestForm purpose={purpose} linkFailed />)
    expect(view.getByRole("alert")).toHaveTextContent("ungültig oder abgelaufen")
    await user.type(view.getByLabelText("E-Mail-Adresse"), "julia@advoc8.test")
    await user.click(view.getByRole("button", { name: "Link anfordern" }))
    expect(
      await view.findByRole("heading", { name: "Bitte prüfen Sie Ihr Postfach." })
    ).toBeInTheDocument()
    expect(requests[0]).toMatchObject({ path, body: { email: "julia@advoc8.test" } })
  })
})

describe("ResetPasswordForm", () => {
  test("saves the new password and returns to the login", async () => {
    const requests = respondWith({ status: true })
    const user = userEvent.setup()
    const view = renderWithProviders(<ResetPasswordForm token="abc" />)
    await user.type(view.getByLabelText("Neues Passwort", { selector: "input" }), "neues-passwort")
    await user.type(
      view.getByLabelText("Passwort wiederholen", { selector: "input" }),
      "neues-passwort"
    )
    await user.click(view.getByRole("button", { name: "Passwort speichern" }))
    expect(requests[0].body).toEqual({ token: "abc", newPassword: "neues-passwort" })
    expect(view.router.replace).toHaveBeenCalledWith("/login?reset=1")
  })
})
