import type { FileType } from "@/features/documents/types/document"

const extensions: Record<string, FileType> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  odt: "application/vnd.oasis.opendocument.text",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  txt: "text/plain",
}

const startsWith = (data: Uint8Array, ...bytes: number[]) =>
  bytes.every((byte, index) => data[index] === byte)

function isText(data: Uint8Array) {
  if (data.includes(0)) return false
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(data)
    return true
  } catch {
    return false
  }
}

/** The type by name, if the content matches. Browsers' claims don't count. */
export function detectFileType(fileName: string, data: Uint8Array): FileType | null {
  const type = extensions[fileName.split(".").pop()?.toLowerCase() ?? ""]
  if (!type || !data.length) return null
  const matches =
    type === "application/pdf"
      ? new TextDecoder("latin1").decode(data.subarray(0, 1024)).includes("%PDF-")
      : type === "image/jpeg"
        ? startsWith(data, 0xff, 0xd8, 0xff)
        : type === "image/png"
          ? startsWith(data, 0x89, 0x50, 0x4e, 0x47)
          : type === "text/plain"
            ? isText(data)
            : startsWith(data, 0x50, 0x4b, 0x03, 0x04)
  return matches ? type : null
}

/** A name that is safe in every file system. */
export const toFileName = (title: string, extension: string) =>
  `${title.replace(/[\\/:*?"<>|\p{Cc}]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "Dokument"}.${extension}`
