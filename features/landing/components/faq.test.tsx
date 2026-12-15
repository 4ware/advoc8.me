import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import userEvent from "@testing-library/user-event"
import { cleanup, render } from "@testing-library/react"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)
import { Faq } from "./faq"

describe("Faq", () => {
  test("renders all questions", () => {
    const { getByRole } = render(<Faq />)
    expect(getByRole("button", { name: "Was ist advoc8.me?" })).toBeInTheDocument()
    expect(
      getByRole("button", { name: "Was bedeutet Open Source für meine Kanzlei?" })
    ).toBeInTheDocument()
  })

  test("opens an answer on click", async () => {
    const user = userEvent.setup()
    const { getByRole, queryByText } = render(<Faq />)

    expect(
      queryByText(/Über „Kanzlei registrieren“/)
    ).not.toBeInTheDocument()

    await user.click(getByRole("button", { name: "Kann ich die Software schon ausprobieren?" }))

    expect(
      getByRole("region", { name: "Kann ich die Software schon ausprobieren?" })
    ).toBeVisible()
    expect(queryByText(/Über „Kanzlei registrieren“/)).toBeVisible()
  })
})
