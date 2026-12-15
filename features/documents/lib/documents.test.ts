import { describe, expect, test } from "bun:test"
import { strFromU8, unzipSync } from "fflate"
import { emptyClient } from "@/features/clients/types/client"
import { detectFileType, toFileName } from "./file-type"
import { parseMarkup, toPlainText } from "./markup"
import { fillPlaceholders, findPlaceholders, getPlaceholderValues } from "./placeholders"
import { renderDocument } from "./render-document"
import { getSearchTerms, markTerms } from "./search-terms"

const bytes = (text: string) => new TextEncoder().encode(text)

test("file types need a matching name and content", () => {
  expect(detectFileType("Klage.PDF", bytes("%PDF-1.7"))).toBe("application/pdf")
  expect(detectFileType("scan.jpeg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg")
  expect(detectFileType("notiz.txt", bytes("Grüße"))).toBe("text/plain")
  for (const [name, data] of [
    ["Klage.pdf", bytes("<html>")],
    ["seite.html", bytes("<html>")],
    ["bild.svg", bytes("<svg/>")],
    ["notiz.txt", new Uint8Array([0x4d, 0x5a, 0x00])],
    ["notiz.txt", new Uint8Array([0xff, 0xfe, 0x41])],
    ["leer.txt", bytes("")],
    ["ohne", bytes("%PDF-")],
  ] as const) {
    expect(detectFileType(name, data)).toBeNull()
  }
  expect(toFileName('Klage: "Koch/Nordbau"\n', "pdf")).toBe("Klage Koch Nordbau.pdf")
  expect(toFileName("///", "pdf")).toBe("Dokument.pdf")
})

test("markup", () => {
  expect(parseMarkup("# Vollmacht\n\n- **Punkt** eins\n5 ** 3")).toEqual([
    { type: "heading", runs: [{ text: "Vollmacht", bold: false }] },
    { type: "paragraph", runs: [] },
    { type: "item", runs: [{ text: "Punkt", bold: true }, { text: " eins", bold: false }] },
    { type: "paragraph", runs: [{ text: "5 ** 3", bold: false }] },
  ])
  expect(toPlainText("# A\n**b** c")).toBe("A\nb c")
})

describe("placeholders", () => {
  const values = (data: object, opponents: string[] = []) =>
    getPlaceholderValues({
      client: { name: "Anna Schmidt", number: 7, data: { ...emptyClient, ...data }, opponents },
      organizationName: "Kanzlei Westend",
      userName: "Julia Meyer",
      today: "2026-12-15",
    })

  test("are replaced, and stay where a value is missing", () => {
    const text = "{{mandant.name}}, {{ Mandant.Straße }}, {{gegner}}, {{datum}}, {{unbekannt}}"
    const filled = fillPlaceholders(text, values({}, ["Nordbau", "Koch"]))
    expect(filled).toBe("Anna Schmidt, {{ Mandant.Straße }}, Nordbau, Koch, 15.12.2026, {{unbekannt}}")
    expect(findPlaceholders(`${filled} {{unbekannt}}`)).toEqual([
      "{{ Mandant.Straße }}",
      "{{unbekannt}}",
    ])
  })

  test("values are never replaced again", () => {
    expect(fillPlaceholders("{{gegner}}", values({}, ["{{datum}} $&"]))).toBe("{{datum}} $&")
  })

  test("salutation", () => {
    const salutation = (data: object) => values(data)["mandant.briefanrede"]
    expect(salutation({ salutation: "Frau", lastName: "Schmidt" })).toBe("Sehr geehrte Frau Schmidt,")
    expect(salutation({ salutation: "Herr Dr.", lastName: "Koch" })).toBe("Sehr geehrter Herr Dr. Koch,")
    for (const data of [{ lastName: "Koch" }, { type: "company", salutation: "Frau" }]) {
      expect(salutation(data)).toBe("Sehr geehrte Damen und Herren,")
    }
  })
})

test("search terms", () => {
  expect(getSearchTerms("  Müller & 'Söhne' | 50%_! ")).toEqual(["müller", "söhne", "50"])
  expect(markTerms("Der Mietvertrag", "VERTRAG")).toEqual([
    { text: "Der Miet", isMatch: false },
    { text: "vertrag", isMatch: true },
  ])
  expect(markTerms("Die \u0002Kündigung\u0003 gilt", "kündigungen")[1]).toEqual({
    text: "Kündigung",
    isMatch: true,
  })
  expect(markTerms("Text", "!?")).toEqual([{ text: "Text", isMatch: false }])
})

describe("renderDocument", () => {
  const letter = {
    title: "Vollmacht",
    organizationName: "Kanzlei Westend",
    content: `# Vollmacht\nFür **Łukasz Öğretmen** über 5 €\n- Punkt\n${"Absatz\n".repeat(120)}`,
  }

  test("creates a PDF with several pages", async () => {
    const pdf = new TextDecoder("latin1").decode(await renderDocument("pdf", letter))
    expect(pdf.startsWith("%PDF-")).toBe(true)
    expect(pdf.match(/\/Type \/Page\b/g)!.length).toBeGreaterThan(2)
  })

  test("creates a Word file", async () => {
    const files = unzipSync(await renderDocument("docx", letter))
    const xml = strFromU8(files["word/document.xml"])
    expect(xml).toContain("Łukasz Öğretmen")
    expect(xml).toContain("<w:b/>")
  })
})
