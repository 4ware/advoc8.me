import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup, render } from "@testing-library/react"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)
import { LandingHeader } from "./landing-header"

describe("LandingHeader", () => {
  test("renders the logo and nav anchors", () => {
    const { getByLabelText, getByRole } = render(<LandingHeader />)
    expect(getByLabelText("advoc8.me Startseite")).toHaveAttribute("href", "#top")
    expect(getByRole("link", { name: "Funktionen" })).toHaveAttribute("href", "#funktionen")
    expect(getByRole("link", { name: "Open Source" })).toHaveAttribute("href", "#open-source")
    expect(getByRole("link", { name: "FAQ" })).toHaveAttribute("href", "#faq")
  })

  test("has the demo CTA", () => {
    const { getByRole } = render(<LandingHeader />)
    expect(getByRole("link", { name: "Demo entdecken" })).toHaveAttribute("href", "#demo")
  })
})
