import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs"

/** The text of each page. */
export async function readPdf(data: Uint8Array) {
  const pdf = await getDocument({ data: data.slice() }).promise
  return Promise.all(
    Array.from({ length: pdf.numPages }, async (_, index) => {
      const { items } = await (await pdf.getPage(index + 1)).getTextContent()
      return items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
    })
  )
}
