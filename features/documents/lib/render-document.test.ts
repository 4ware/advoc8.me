import { expect, test } from "bun:test"
import { readPdf } from "@/tests/pdf"
import { renderDocument } from "./render-document"

test("letters have a letterhead and page numbers", async () => {
  const content = "Sehr geehrte Frau Łukasz\n".repeat(80)
  const pages = await readPdf(
    await renderDocument("pdf", { title: "Brief", organizationName: "Kanzlei Westend", content })
  )
  expect(pages).toHaveLength(2)
  expect(pages[0]).toContain("Frau Łukasz")
  pages.forEach((page, index) => {
    expect(page).toContain("Kanzlei Westend")
    expect(page).toContain(`Seite ${index + 1} von 2`)
  })
})
