import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup, render } from "@testing-library/react"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)
import { Hero } from "./hero"

describe("Hero", () => {
  test("renders the headline and badges", () => {
    const { getByRole, getByText } = render(<Hero />)
    expect(getByRole("heading", { level: 1 })).toHaveTextContent(
      "Mehr Recht.Weniger Verwaltung."
    )
    expect(getByText("Offen statt abhängig")).toBeInTheDocument()
    expect(getByText("Für Kanzleien gedacht")).toBeInTheDocument()
  })

  test("links both CTAs", () => {
    const { getByRole } = render(<Hero />)
    expect(getByRole("link", { name: "Demo entdecken" })).toHaveAttribute("href", "#demo")
    expect(getByRole("link", { name: "Open Source kennenlernen" })).toHaveAttribute(
      "href",
      "#open-source"
    )
  })
})
