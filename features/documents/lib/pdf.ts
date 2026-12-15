import type { PDFDocumentLoadingTask } from "pdfjs-dist"

const assets = "/vendor/pdfjs"

/** Opens a PDF in the browser. Call `destroy()` on the task when done. */
export async function openPdf(data: ArrayBuffer): Promise<PDFDocumentLoadingTask> {
  // Loaded only where a PDF is shown; the legacy build runs in older browsers.
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs")
  pdfjs.GlobalWorkerOptions.workerSrc = `${assets}/pdf.worker.min.mjs`
  return pdfjs.getDocument({
    // pdf.js hands the data over to its worker, which would empty the original.
    data: new Uint8Array(data.slice(0)),
    cMapUrl: `${assets}/cmaps/`,
    standardFontDataUrl: `${assets}/standard_fonts/`,
    wasmUrl: `${assets}/wasm/`,
    iccUrl: `${assets}/iccs/`,
  }) as PDFDocumentLoadingTask
}
