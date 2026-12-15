import "@/tests/setup"
import { expect, test } from "bun:test"
import { strToU8, zipSync } from "fflate"
import { readOffice, readText } from "./read-text"
import { renderDocument } from "./render-document"

const zip = (files: Record<string, string>) =>
  zipSync(
    Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)]))
  ).slice().buffer

test("reads Word files", async () => {
  const letter = { title: "T", organizationName: "Kanzlei Westend", content: "Erster\nZweiter & **dritter**" }
  const text = await readOffice((await renderDocument("docx", letter)).buffer)
  expect(text).toContain("Erster\nZweiter & dritter")
  expect(text).toContain("Kanzlei Westend")
})

test("reads Excel and OpenDocument files", async () => {
  expect(
    await readOffice(zip({ "xl/sharedStrings.xml": "<sst><si><t>Miete</t></si><si><t>Strom</t></si></sst>" }))
  ).toBe("Miete\nStrom")
  expect(
    await readOffice(
      zip({
        "content.xml": '<a xmlns:text="x"><text:p>Eins</text:p><text:p>Zwei</text:p></a>',
        "styles.xml": "<a>nicht</a>",
      })
    )
  ).toBe("Eins\nZwei")
})

test("copes with damaged files and plain text", async () => {
  expect(await readOffice(strToU8("PK kaputt").slice().buffer)).toBe("")
  expect(await readText("text/plain", strToU8("Grüße").slice().buffer)).toBe("Grüße")
})
