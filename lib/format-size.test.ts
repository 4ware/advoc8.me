import { expect, test } from "bun:test"
import { formatSize } from "./format-size"

test("formats sizes", () => {
  expect(formatSize(5)).toBe("0,1 KB")
  expect(formatSize(2048)).toBe("2 KB")
  expect(formatSize(1.5 * 1024 * 1024)).toBe("1,5 MB")
})
