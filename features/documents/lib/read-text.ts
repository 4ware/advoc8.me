import { openPdf } from "@/features/documents/lib/pdf"
import type { FileType } from "@/features/documents/types/document"

type Recognize = (image: Blob | HTMLCanvasElement) => Promise<string>

/** Starts the text recognition on first use and stops it at the end. */
async function withRecognition<T>(work: (recognize: Recognize) => Promise<T>) {
  let starting: Promise<import("tesseract.js").Worker> | undefined
  const start = async () => {
    const { createWorker, OEM } = await import("tesseract.js")
    return createWorker("deu", OEM.LSTM_ONLY, {
      workerPath: "/vendor/ocr/worker.min.js",
      corePath: "/vendor/ocr",
      langPath: "/vendor/ocr",
      workerBlobURL: false,
    })
  }
  try {
    return await work(async (image) => {
      const worker = await (starting ??= start())
      return (await worker.recognize(image)).data.text
    })
  } finally {
    await starting?.then(
      (worker) => worker.terminate(),
      () => {}
    )
  }
}

/** Fewer characters are a page number or stamp on an otherwise scanned page. */
const MIN_PAGE_TEXT = 30
/** Wide enough for small print on an A4 page: about 200 dpi. */
const SCAN_WIDTH = 1700

async function readPdf(data: ArrayBuffer, recognize: Recognize) {
  const task = await openPdf(data)
  try {
    const pdf = await task.promise
    const pages: string[] = []
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number)
      const { items } = await page.getTextContent()
      let text = items
        .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : ""))
        .join("")
      if (text.trim().length < MIN_PAGE_TEXT) {
        const canvas = document.createElement("canvas")
        const viewport = page.getViewport({
          scale: SCAN_WIDTH / page.getViewport({ scale: 1 }).width,
        })
        canvas.width = viewport.width
        canvas.height = viewport.height
        await page.render({ canvas, viewport }).promise
        const recognized = await recognize(canvas)
        // Frees the memory at once, long files would add up.
        canvas.width = canvas.height = 0
        if (recognized.trim().length > text.trim().length) text = recognized
      }
      page.cleanup()
      pages.push(text)
    }
    return pages.join("\n\n")
  } catch (error) {
    // Protected by a password or damaged: there is no text to be had.
    const name = error instanceof Error ? error.name : ""
    if (name === "PasswordException" || name === "InvalidPDFException") return ""
    throw error
  } finally {
    await task.destroy()
  }
}

const officeParts =
  /^(word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)|xl\/sharedStrings|content)\.xml$/

/** Word, Excel and OpenDocument files are zipped XML. */
export async function readOffice(data: ArrayBuffer) {
  const { strFromU8, unzipSync } = await import("fflate")
  let files: ReturnType<typeof unzipSync>
  try {
    files = unzipSync(new Uint8Array(data), { filter: ({ name }) => officeParts.test(name) })
  } catch {
    return "" // Damaged or protected by a password.
  }
  return Object.values(files)
    .map((file) => {
      const xml = strFromU8(file)
        // Ends of paragraphs, cells and lines separate words.
        .replace(/<\/(w:p|si|text:p|text:h)>|<(w:br|w:tab|text:tab|text:line-break|text:s)\b[^>]*\/>/g, " \n$&")
      return new DOMParser().parseFromString(xml, "text/xml").documentElement.textContent
    })
    .join("\n")
    .replace(/[^\S\n]*\n\s*/g, "\n")
    .trim()
}

/**
 * Reads the text of a file, in the browser of the user: the file stays between
 * them and the Kanzlei's storage, and scans don't keep the server busy.
 */
export async function readText(fileType: FileType, data: ArrayBuffer) {
  switch (fileType) {
    case "application/pdf":
      return withRecognition((recognize) => readPdf(data, recognize))
    case "image/jpeg":
    case "image/png":
      return withRecognition((recognize) => recognize(new Blob([data], { type: fileType })))
    case "text/plain":
      return new TextDecoder().decode(data)
    default:
      return readOffice(data)
  }
}
