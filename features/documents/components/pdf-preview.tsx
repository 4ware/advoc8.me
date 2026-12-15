"use client"

import * as React from "react"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react"
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist"
import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import { openPdf } from "@/features/documents/lib/pdf"

function PdfPage({
  pdf,
  number,
  zoom,
}: {
  pdf: PDFDocumentProxy
  number: number
  zoom: number
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)

  React.useEffect(() => {
    let cancel = () => {}
    let isCancelled = false
    const draw = async () => {
      const page = await pdf.getPage(number)
      const canvas = canvasRef.current
      if (isCancelled || !canvas) return
      // Sharp on high-resolution screens, within what phones can handle.
      const width = Math.min(canvas.clientWidth * window.devicePixelRatio, 3000)
      const viewport = page.getViewport({
        scale: width / page.getViewport({ scale: 1 }).width,
      })
      canvas.width = viewport.width
      canvas.height = viewport.height
      const rendering = page.render({ canvas, viewport })
      cancel = () => rendering.cancel()
      await rendering.promise
    }
    draw().catch((error) => {
      if (!isCancelled) console.error("Page could not be drawn", error)
    })
    return () => {
      isCancelled = true
      cancel()
    }
  }, [pdf, number, zoom])

  return (
    <canvas
      // A canvas can only be drawn on by one page at a time.
      key={`${number}-${zoom}`}
      ref={canvasRef}
      role="img"
      aria-label={`Seite ${number} von ${pdf.numPages}`}
      className="mx-auto block bg-white shadow-sm"
      style={{ width: `${zoom * 100}%` }}
    />
  )
}

const zoomLevels = [1, 1.5, 2]

/** Draws a PDF page by page; nothing in the file is ever run. */
export function PdfPreview({ data }: { data: ArrayBuffer }) {
  const [pdf, setPdf] = React.useState<PDFDocumentProxy>()
  const [error, setError] = React.useState<string>()
  const [number, setNumber] = React.useState(1)
  const [zoom, setZoom] = React.useState(0)

  React.useEffect(() => {
    let isCancelled = false
    let task: PDFDocumentLoadingTask | undefined
    const open = async () => {
      task = await openPdf(data)
      if (isCancelled) return void task.destroy()
      const opened = await task.promise
      if (!isCancelled) setPdf(opened)
    }
    open().catch((reason) => {
      if (isCancelled) return
      setError(
        reason instanceof Error && reason.name === "PasswordException"
          ? "Diese PDF-Datei ist mit einem Passwort geschützt. Bitte laden Sie sie herunter."
          : "Diese PDF-Datei lässt sich nicht anzeigen. Bitte laden Sie sie herunter."
      )
    })
    return () => {
      isCancelled = true
      void task?.destroy()
    }
  }, [data])

  if (error) {
    return (
      <div className="p-5">
        <FormMessage>{error}</FormMessage>
      </div>
    )
  }
  if (!pdf) {
    return (
      <p role="status" className="p-5 text-sm text-muted-foreground">
        Vorschau wird geladen …
      </p>
    )
  }
  return (
    <>
      <div className="flex items-center gap-2 border-b px-5 py-2 text-sm">
        <Button
          variant="outline"
          size="icon"
          aria-label="Vorherige Seite"
          disabled={number === 1}
          onClick={() => setNumber(number - 1)}
        >
          <ChevronLeftIcon />
        </Button>
        <span aria-live="polite">
          Seite {number} von {pdf.numPages}
        </span>
        <Button
          variant="outline"
          size="icon"
          aria-label="Nächste Seite"
          disabled={number === pdf.numPages}
          onClick={() => setNumber(number + 1)}
        >
          <ChevronRightIcon />
        </Button>
        <Button
          className="ml-auto"
          variant="outline"
          size="icon"
          aria-label="Verkleinern"
          disabled={zoom === 0}
          onClick={() => setZoom(zoom - 1)}
        >
          <ZoomOutIcon />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Vergrößern"
          disabled={zoom === zoomLevels.length - 1}
          onClick={() => setZoom(zoom + 1)}
        >
          <ZoomInIcon />
        </Button>
      </div>
      {/* Focusable, so it can be scrolled with the keyboard. */}
      <div
        tabIndex={0}
        role="region"
        aria-label="Vorschau"
        className="max-h-[80svh] overflow-auto bg-muted/40 p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      >
        <PdfPage pdf={pdf} number={number} zoom={zoomLevels[zoom]} />
      </div>
    </>
  )
}
