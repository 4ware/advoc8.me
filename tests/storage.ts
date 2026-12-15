import type { Storage } from "@/lib/storage"

const shared = globalThis as { __advoc8Files?: Map<string, Uint8Array> }

/** Files stored during tests, by key. */
export const storedFiles = (shared.__advoc8Files ??= new Map())

export const memoryStorage: Storage = {
  put: async (key, data) => {
    storedFiles.set(key, data)
  },
  get: async (key) => {
    const data = storedFiles.get(key)
    if (!data) throw new Error("No such file")
    return new Uint8Array(data).buffer
  },
  delete: async (key) => {
    storedFiles.delete(key)
  },
}
