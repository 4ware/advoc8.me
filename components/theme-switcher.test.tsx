import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import userEvent from "@testing-library/user-event"
import { cleanup, render } from "@testing-library/react"
import { ThemeProvider } from "./theme-provider"
import { ThemeSwitcher } from "./theme-switcher"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)

afterEach(() => {
  document.documentElement.className = ""
  localStorage.clear()
})

function renderSwitcher() {
  return render(
    <ThemeProvider>
      <ThemeSwitcher />
    </ThemeProvider>
  )
}

describe("ThemeSwitcher", () => {
  test("renders an accessible toggle button", () => {
    const { getByRole } = renderSwitcher()
    expect(getByRole("button", { name: "Farbschema wechseln" })).toBeInTheDocument()
  })

  test("toggles the dark class on the document element", async () => {
    const user = userEvent.setup()
    const { getByRole } = renderSwitcher()
    const button = getByRole("button", { name: "Farbschema wechseln" })

    expect(document.documentElement.classList.contains("dark")).toBe(false)
    await user.click(button)
    expect(document.documentElement.classList.contains("dark")).toBe(true)
    await user.click(button)
    expect(document.documentElement.classList.contains("dark")).toBe(false)
  })
})
