/**
 * Copies the files that the PDF preview and the text recognition load in the
 * browser to `public/vendor`. Served by ourselves, so no document and no visit
 * becomes known to another company.
 */
import { cpSync, mkdirSync, rmSync } from "node:fs"

const target = "public/vendor"
rmSync(target, { recursive: true, force: true })
mkdirSync(target, { recursive: true })

const copy = (from, to) =>
  cpSync(`node_modules/${from}`, `${target}/${to}`, { recursive: true })

copy("pdfjs-dist/legacy/build/pdf.worker.min.mjs", "pdfjs/pdf.worker.min.mjs")
for (const folder of ["cmaps", "standard_fonts", "wasm", "iccs"]) {
  copy(`pdfjs-dist/${folder}`, `pdfjs/${folder}`)
}
copy("tesseract.js/dist/worker.min.js", "ocr/worker.min.js")
for (const variant of ["", "-simd", "-relaxedsimd"]) {
  const file = `tesseract-core${variant}-lstm.wasm.js`
  copy(`tesseract.js-core/${file}`, `ocr/${file}`)
}
copy("@tesseract.js-data/deu/4.0.0_best_int/deu.traineddata.gz", "ocr/deu.traineddata.gz")
