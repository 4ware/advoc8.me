import "@/tests/setup"
import { expect, test } from "bun:test"

test("a download leaves the page where it is", async () => {
  const link = document.createElement("a")
  link.href = "blob:x"
  link.download = "zeiten.csv"
  link.click()
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(window.location.href).toBe("http://localhost:3000/")
})
