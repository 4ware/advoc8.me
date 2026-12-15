import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup, render } from "@testing-library/react"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)
import { Button } from "./button"

// Note: under `bun test`, module-level bindings like `screen` are created
// before the DOM is registered, so use the queries returned by `render()`.
describe("Button", () => {
  test("renders its content as a button", () => {
    const { getByRole } = render(<Button>Save</Button>)
    expect(getByRole("button", { name: "Save" })).toBeInTheDocument()
  })

  test("supports the outline variant", () => {
    const { getByRole } = render(<Button variant="outline">Cancel</Button>)
    expect(getByRole("button", { name: "Cancel" }).className).toContain("border")
  })
})
