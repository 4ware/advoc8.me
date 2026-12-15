import { downloadFile } from "@/lib/download-file"

/** Saves data as a JSON file on the user's computer. */
export const downloadJson = (fileName: string, data: unknown) =>
  downloadFile(fileName, JSON.stringify(data, null, 2), "application/json")
