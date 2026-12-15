import "@/tests/setup"
import { expect, test } from "bun:test"
import { MAX_FILE_BYTES } from "@/features/documents/types/document"
import { createUploader, getTitle } from "./uploader"

const create = (maxFiles?: number) =>
  createUploader({
    endpoint: "/api/documents",
    meta: { title: "", clientId: "c1" },
    maxFiles,
    onSaved: () => {},
  })
const file = (name: string, size = 1) => ({ name, type: "", data: new Blob([new Uint8Array(size)]) })

test("makes a title of the file name", () => {
  expect(getTitle("Klage.2026.pdf")).toBe("Klage.2026")
  expect(getTitle(".pdf")).toBe("Dokument")
  expect(getTitle("x".repeat(300))).toHaveLength(200)
})

test("gives every file its title and the shared details", () => {
  const uppy = create()
  const id = uppy.addFile(file("Klage.PDF"))
  uppy.setMeta({ clientId: "c2" })
  expect(uppy.getFile(id).meta).toMatchObject({ title: "Klage", clientId: "c2" })
})

test("refuses wrong, large and too many files in German", () => {
  const uppy = create(1)
  expect(() => uppy.addFile(file("Programm.exe"))).toThrow(/nur folgende Dateitypen/)
  expect(() => uppy.addFile(file("Groß.pdf", MAX_FILE_BYTES + 1))).toThrow(/größer/)
  uppy.addFile(file("Eins.pdf"))
  expect(() => uppy.addFile(file("Zwei.pdf"))).toThrow(/Datei/)
})
