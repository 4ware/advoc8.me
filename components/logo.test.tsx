import "@/tests/setup"
import { afterEach, describe, expect, test } from "bun:test"
import { cleanup, render } from "@testing-library/react"

// bun test does not run RTL auto-cleanup across test files.
afterEach(cleanup)
import { Logo } from "./logo"

describe("Logo", () => {
  test("renders the mark and the wordmark", () => {
    const { getByText, getAllByText } = render(<Logo />)
    expect(getByText("a")).toBeInTheDocument()
    expect(getAllByText("8").length).toBe(2)
    expect(getByText("advoc")).toBeInTheDocument()
    expect(getByText(".me")).toBeInTheDocument()
  })

  test("can hide the wordmark", () => {
    const { getByText, queryByText } = render(<Logo wordmark={false} />)
    expect(getByText("a")).toBeInTheDocument()
    expect(queryByText("advoc")).not.toBeInTheDocument()
    expect(queryByText(".me")).not.toBeInTheDocument()
  })
})
