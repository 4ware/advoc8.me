import { describe, expect, test } from "bun:test"
import { cn } from "./utils"

describe("cn", () => {
  test("joins class names", () => {
    expect(cn("px-2", "py-1")).toBe("px-2 py-1")
  })

  test("lets later tailwind classes win", () => {
    expect(cn("px-2", "px-4")).toBe("px-4")
  })

  test("ignores falsy values", () => {
    expect(cn("px-2", undefined, false && "py-1")).toBe("px-2")
  })
})
