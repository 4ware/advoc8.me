import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup, render } from "@testing-library/react"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)
import { Hero } from "./hero"
import { LandingDialogProvider } from "./landing-dialog-provider"

function renderHero() {
  return render(
    <LandingDialogProvider>
      <Hero />
    </LandingDialogProvider>
  )
}

describe("Hero", () => {
  test("renders the headline and badges", () => {
    const { getByRole, getByText } = renderHero()
    const heading = getByRole("heading", { level: 1 })
    expect(heading.textContent).toContain("Mehr Recht.")
    expect(heading.textContent).toContain("Verwaltung.")
    expect(getByText("Offen statt abhängig")).toBeInTheDocument()
    expect(getByText("Für Kanzleien gedacht")).toBeInTheDocument()
  })

  test("links to the signup and the open source section", () => {
    const { getByRole } = renderHero()
    expect(getByRole("link", { name: "Kanzlei registrieren" })).toHaveAttribute(
      "href",
      "/signup"
    )
    expect(getByRole("link", { name: "Open Source kennenlernen" })).toHaveAttribute(
      "href",
      "#open-source"
    )
  })
})
