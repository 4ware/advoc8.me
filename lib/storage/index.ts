import { AwsClient } from "aws4fetch"
import { z } from "zod"
import { parseEnv } from "@/lib/parse-env"

const storageEnvSchema = z.object({
  AWS_ENDPOINT_URL_S3: z.url({ error: "must be the storage address of the Neon branch" }),
  AWS_REGION: z.string({ error: "is missing" }).min(1, { error: "is missing" }),
  AWS_ACCESS_KEY_ID: z.string({ error: "is missing" }).min(1, { error: "is missing" }),
  AWS_SECRET_ACCESS_KEY: z.string({ error: "is missing" }).min(1, { error: "is missing" }),
})

/** Private bucket, created once on every permanent Neon branch. */
const BUCKET = "documents"

export type Storage = {
  put: (key: string, data: Uint8Array<ArrayBuffer>) => Promise<void>
  get: (key: string) => Promise<ArrayBuffer>
  /** Succeeds if the file is already gone. */
  delete: (key: string) => Promise<void>
}

const ATTEMPTS = 4

export function createStorage(
  source: Record<string, string | undefined> = process.env,
  wait = (attempt: number) => new Promise((resolve) => setTimeout(resolve, 100 * 2 ** attempt))
): Storage {
  const env = parseEnv(storageEnvSchema, source)
  const client = new AwsClient({
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
    region: env.AWS_REGION,
    service: "s3",
  })
  const send = async (method: string, url: string, body?: Uint8Array<ArrayBuffer>) => {
    const { headers } = await client.sign(url, { method, body })
    // Not `client.fetch()`: it sends a `Request`, which Next's own `fetch` may
    // turn into a stream without a length, and the storage refuses those.
    return fetch(url, { method, headers, body, cache: "no-store" })
  }
  const request = async (method: string, key: string, body?: Uint8Array<ArrayBuffer>) => {
    const url = new URL(`/${BUCKET}/${key}`, env.AWS_ENDPOINT_URL_S3).toString()
    for (let attempt = 1; ; attempt++) {
      const response = await send(method, url, body).catch((error: unknown) => {
        if (attempt === ATTEMPTS) throw error
      })
      if (response?.ok || (method === "DELETE" && response?.status === 404)) return response
      if (attempt === ATTEMPTS || (response && response.status < 500)) {
        throw new Error(`Storage ${method} failed with status ${response?.status}`)
      }
      await response?.body?.cancel()
      await wait(attempt)
    }
  }
  return {
    put: async (key, data) => {
      await request("PUT", key, data)
    },
    get: async (key) => (await request("GET", key)).arrayBuffer(),
    delete: async (key) => {
      await request("DELETE", key)
    },
  }
}

// On globalThis, because bun's preload and the tests load separate copies.
const testing = globalThis as { __advoc8TestStorage?: Storage }

/** S3-compatible object storage for files. Server-side only. */
export const getStorage = (): Storage => testing.__advoc8TestStorage ?? createStorage()

export function setStorageForTesting(storage: Storage) {
  testing.__advoc8TestStorage = storage
}
