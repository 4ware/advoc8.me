import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup, render, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ThemeProvider } from "@/components/theme-provider"
import { license, projectUrl } from "@/features/landing/lib/content"
import { DialogButton } from "./dialog-button"
import { LandingPage } from "./landing-page"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

function renderPage() {
  return render(
    <ThemeProvider>
      <LandingPage />
    </ThemeProvider>
  )
}

const body = () => within(document.body)

describe("LandingPage", () => {
  test("renders every section", () => {
    const { getByRole, getByText } = renderPage()
    expect(getByRole("heading", { level: 1 })).toBeInTheDocument()
    expect(getByRole("region", { name: "Unsere Prinzipien" })).toBeInTheDocument()
    expect(getByRole("heading", { name: /Der Kanzleialltag ist komplex/ })).toBeInTheDocument()
    expect(getByRole("heading", { name: /Kein geschlossenes System/ })).toBeInTheDocument()
    expect(getByRole("heading", { name: /Offene Fragen/ })).toBeInTheDocument()
    expect(getByRole("heading", { name: /Ein guter Kanzleitag/ })).toBeInTheDocument()
    expect(getByText("Offene Software. Für eine starke Kanzlei.")).toBeInTheDocument()
  })

  test("names the license in the footer", () => {
    const { getByRole } = renderPage()
    expect(getByRole("link", { name: "Lizenz: AGPL-3.0" })).toHaveAttribute("href", license.url)
  })

  test("leads to the signup from every call to action", () => {
    const { getAllByRole, queryByText } = renderPage()
    // Mobile menu, hero, three feature cards and the closing section.
    const links = getAllByRole("link", { name: /^Kanzlei registrieren/ })
    expect(links).toHaveLength(6)
    for (const link of links) expect(link).toHaveAttribute("href", "/signup")
    expect(queryByText(/Demo/)).not.toBeInTheDocument()
  })

  test("the open source dialog leads to the signup and closes again", async () => {
    const user = userEvent.setup()
    const { getByRole } = renderPage()
    await user.click(getByRole("button", { name: "Das offene Projekt entdecken" }))
    const dialog = body().getByRole("dialog", { name: "Offener Code. Gemeinsame Zukunft." })
    expect(
      within(dialog).getByRole("link", { name: "GNU Affero General Public License, Version 3" })
    ).toHaveAttribute("href", license.url)
    expect(within(dialog).getByRole("link", { name: "auf GitHub" })).toHaveAttribute(
      "href",
      projectUrl
    )
    expect(within(dialog).getByRole("link", { name: "Kanzlei registrieren" })).toHaveAttribute(
      "href",
      "/signup"
    )

    await user.click(within(dialog).getByRole("button", { name: "Dialog schließen" }))
    await waitFor(() => expect(body().queryByRole("dialog")).not.toBeInTheDocument())
  })
})

describe("DialogButton", () => {
  test("requires the dialog provider", () => {
    expect(() => render(<DialogButton dialog="source">Projekt</DialogButton>)).toThrow(
      "LandingDialogProvider"
    )
  })
})
