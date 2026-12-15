import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup, render } from "@testing-library/react"
import { ThemeProvider } from "@/components/theme-provider"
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
      <LandingHeader />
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

  test("has the demo CTA", () => {
    const { getByRole } = renderHeader()
    expect(getByRole("link", { name: "Demo entdecken" })).toHaveAttribute("href", "#demo")
  })

  test("includes the theme switcher", () => {
    const { getByRole } = renderHeader()
    expect(getByRole("button", { name: "Farbschema wechseln" })).toBeInTheDocument()
  })
})
