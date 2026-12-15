import { downloadFile } from "@/lib/download-file"

export type CsvValue = string | number | null

function toField(value: CsvValue) {
  if (value === null) return ""
  if (typeof value === "number") return String(value).replace(".", ",")
  // Spreadsheets would run a text that starts like a formula.
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[";\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** Semicolons and decimal commas, as a German Excel expects them. */
export const toCsv = (rows: CsvValue[][]) =>
  rows.map((row) => row.map(toField).join(";")).join("\r\n")

/** With a byte order mark, or Excel would garble the umlauts. */
export const downloadCsv = (fileName: string, rows: CsvValue[][]) =>
  downloadFile(fileName, `﻿${toCsv(rows)}`, "text/csv;charset=utf-8")
