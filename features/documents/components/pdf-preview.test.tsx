import "@/tests/setup"
import { cleanup, render, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import type { PDFDocumentLoadingTask } from "pdfjs-dist"
import { afterEach, expect, mock, spyOn, test } from "bun:test"
import * as pdf from "@/features/documents/lib/pdf"
import { PdfPreview } from "./pdf-preview"

afterEach(() => {
  cleanup()
  mock.restore()
})

/** PDF.js can't draw without a browser, so only its answers are replaced. */
function serve(document: Promise<unknown>) {
  const destroy = mock(async () => {})
  spyOn(pdf, "openPdf").mockResolvedValue({
    promise: document,
    destroy,
  } as unknown as PDFDocumentLoadingTask)
  return destroy
}
const failWith = (name: string) =>
  Promise.reject(Object.assign(new Error("not readable"), { name }))

const data = new ArrayBuffer(8)

test("turns pages within the document and zooms within its limits", async () => {
  const drawn: number[] = []
  serve(
    Promise.resolve({
      numPages: 2,
      getPage: async (number: number) => ({
        getViewport: () => ({ width: 100, height: 140 }),
        render: () => {
          drawn.push(number)
          return { promise: Promise.resolve(), cancel: () => {} }
        },
      }),
    })
  )
  const { findByRole, getByRole } = render(<PdfPreview data={data} />)
  expect(await findByRole("img", { name: "Seite 1 von 2" })).toBeInTheDocument()
  const back = getByRole("button", { name: "Vorherige Seite" })
  const next = getByRole("button", { name: "Nächste Seite" })
  expect(back).toBeDisabled()
  await userEvent.click(next)
  expect(getByRole("img", { name: "Seite 2 von 2" })).toBeInTheDocument()
  expect(next).toBeDisabled()
  expect(back).toBeEnabled()
  expect(drawn).toEqual([1, 2])

  const larger = getByRole("button", { name: "Vergrößern" })
  expect(getByRole("button", { name: "Verkleinern" })).toBeDisabled()
  await userEvent.click(larger)
  await userEvent.click(larger)
  expect(getByRole("img")).toHaveStyle({ width: "200%" })
  expect(larger).toBeDisabled()
})

test.each([
  ["PasswordException", /mit einem Passwort geschützt/],
  ["InvalidPDFException", /lässt sich nicht anzeigen/],
])("says what to do after a %s", async (name, message) => {
  serve(failWith(name))
  const { findByText, queryByRole } = render(<PdfPreview data={data} />)
  expect(await findByText(message)).toBeInTheDocument()
  expect(queryByRole("status")).toBeNull()
})

test("frees the document when it is closed", async () => {
  const destroy = serve(Promise.resolve({ numPages: 1, getPage: () => new Promise(() => {}) }))
  const { findByRole, unmount } = render(<PdfPreview data={data} />)
  await findByRole("img")
  expect(destroy).not.toHaveBeenCalled()
  unmount()
  expect(destroy).toHaveBeenCalledTimes(1)
})

test("frees the document when it is closed before it has opened", async () => {
  const destroy = mock(async () => {})
  let open: (task: PDFDocumentLoadingTask) => void = () => {}
  spyOn(pdf, "openPdf").mockReturnValue(new Promise((resolve) => (open = resolve)))
  const { unmount } = render(<PdfPreview data={data} />)
  unmount()
  open({ promise: new Promise(() => {}), destroy } as unknown as PDFDocumentLoadingTask)
  await waitFor(() => expect(destroy).toHaveBeenCalledTimes(1))
})

test("doesn't draw a page that was left before it was ready", async () => {
  const drawn: number[] = []
  const ready: Array<() => void> = []
  serve(
    Promise.resolve({
      numPages: 2,
      getPage: (number: number) =>
        new Promise((resolve) =>
          ready.push(() =>
            resolve({
              getViewport: () => ({ width: 100, height: 140 }),
              render: () => {
                drawn.push(number)
                return { promise: Promise.resolve(), cancel: () => {} }
              },
            })
          )
        ),
    })
  )
  const { findByRole, getByRole } = render(<PdfPreview data={data} />)
  await findByRole("img", { name: "Seite 1 von 2" })
  await userEvent.click(getByRole("button", { name: "Nächste Seite" }))
  ready.forEach((answer) => answer())
  await waitFor(() => expect(drawn).toContain(2))
  expect(drawn).toEqual([2])
})
