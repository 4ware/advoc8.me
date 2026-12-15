import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup, render, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ThemeProvider } from "@/components/theme-provider"
import { LandingDialogProvider } from "./landing-dialog-provider"
import { LandingHeader } from "./landing-header"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

afterEach(() => {
  document.documentElement.className = ""
  localStorage.clear()
})

function renderHeader() {
  return render(
    <ThemeProvider>
      <LandingDialogProvider>
        <LandingHeader />
      </LandingDialogProvider>
    </ThemeProvider>
  )
}

describe("LandingHeader", () => {
  test("renders the logo and nav anchors", () => {
    const { getByLabelText, getByRole } = renderHeader()
    expect(getByLabelText("advoc8.me Startseite")).toHaveAttribute("href", "#top")
    expect(getByRole("link", { name: "Funktionen" })).toHaveAttribute("href", "#funktionen")
    expect(getByRole("link", { name: "Open Source" })).toHaveAttribute("href", "#open-source")
    expect(getByRole("link", { name: "FAQ" })).toHaveAttribute("href", "#faq")
  })

  test("links to login and signup in the bar and in the mobile menu", () => {
    const { getByRole, getAllByRole } = renderHeader()
    const menu = within(getByRole("navigation", { name: "Hauptnavigation" }))
    expect(menu.getByRole("link", { name: "Anmelden" })).toHaveAttribute("href", "/login")
    expect(menu.getByRole("link", { name: "Kanzlei registrieren" })).toHaveAttribute(
      "href",
      "/signup"
    )
    expect(getAllByRole("link", { name: "Anmelden" })).toHaveLength(2)
    expect(getByRole("link", { name: "Registrieren" })).toHaveAttribute("href", "/signup")
  })

  test("toggles the mobile menu and closes it after navigating", async () => {
    const user = userEvent.setup()
    const { getByRole } = renderHeader()
    await user.click(getByRole("button", { name: "Menü öffnen" }))
    expect(getByRole("button", { name: "Menü schließen" })).toHaveAttribute(
      "aria-expanded",
      "true"
    )
    await user.click(getByRole("link", { name: "FAQ" }))
    expect(getByRole("button", { name: "Menü öffnen" })).toHaveAttribute(
      "aria-expanded",
      "false"
    )
  })

  test("includes the theme switcher", () => {
    const { getByRole } = renderHeader()
    expect(getByRole("button", { name: "Farbschema wechseln" })).toBeInTheDocument()
  })
})
