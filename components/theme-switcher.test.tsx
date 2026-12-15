import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import userEvent from "@testing-library/user-event"
import { cleanup, render, within } from "@testing-library/react"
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

const isDark = () => document.documentElement.classList.contains("dark")

describe("ThemeSwitcher", () => {
  test("offers light, dark and system, which is the default", async () => {
    const user = userEvent.setup()
    const { getByRole } = renderSwitcher()
    await user.click(getByRole("button", { name: "Farbschema wechseln" }))
    const items = await within(document.body).findAllByRole("menuitemradio")
    expect(items.map((item) => item.textContent)).toEqual(["Hell", "Dunkel", "System"])
    expect(items.map((item) => item.getAttribute("aria-checked"))).toEqual(["false", "false", "true"])
  })

  test("applies and remembers the choice", async () => {
    const user = userEvent.setup()
    const { getByRole } = renderSwitcher()
    const choose = async (name: string) => {
      await user.click(getByRole("button", { name: "Farbschema wechseln" }))
      await user.click(await within(document.body).findByRole("menuitemradio", { name }))
    }
    await choose("Dunkel")
    expect(isDark()).toBe(true)
    expect(localStorage.getItem("theme")).toBe("dark")
    await choose("Hell")
    expect(isDark()).toBe(false)
    await choose("System")
    expect(localStorage.getItem("theme")).toBe("system")
  })

  test("typing in the open menu doesn't trigger the D shortcut", async () => {
    const user = userEvent.setup()
    const { getByRole } = renderSwitcher()
    await user.keyboard("d")
    expect(isDark()).toBe(true)
    await user.click(getByRole("button", { name: "Farbschema wechseln" }))
    await within(document.body).findByRole("menu")
    await user.keyboard("d")
    expect(isDark()).toBe(true)
  })
})
