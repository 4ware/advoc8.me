import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup, render, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ThemeProvider } from "@/components/theme-provider"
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

  test("opens the demo from a feature card and closes it again", async () => {
    const user = userEvent.setup()
    const { getByRole } = renderPage()
    await user.click(
      getByRole("button", { name: "Digitale Akten in der Vorschau entdecken" })
    )
    expect(
      body().getByRole("dialog", { name: "Ihre Kanzlei auf einen Blick." })
    ).toBeInTheDocument()

    await user.click(body().getByRole("button", { name: "Vorschau schließen" }))
    await waitFor(() => expect(body().queryByRole("dialog")).not.toBeInTheDocument())
  })

  test("leads from the open source dialog to the demo", async () => {
    const user = userEvent.setup()
    const { getByRole } = renderPage()
    await user.click(getByRole("button", { name: "Das offene Projekt entdecken" }))
    expect(
      body().getByRole("dialog", { name: "Offener Code. Gemeinsame Zukunft." })
    ).toBeInTheDocument()

    await user.click(body().getByRole("button", { name: "Produktvorschau ansehen" }))
    expect(
      body().getByRole("dialog", { name: "Ihre Kanzlei auf einen Blick." })
    ).toBeInTheDocument()
  })
})

describe("DialogButton", () => {
  test("requires the dialog provider", () => {
    expect(() => render(<DialogButton dialog="demo">Demo</DialogButton>)).toThrow(
      "LandingDialogProvider"
    )
  })
})
