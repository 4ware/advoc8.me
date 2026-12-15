import { afterEach, expect, spyOn, test } from "bun:test"
import { createStorage } from "."

const storage = () =>
  createStorage(
    {
      AWS_ENDPOINT_URL_S3: "https://storage.advoc8.test",
      AWS_REGION: "eu-central-1",
      AWS_ACCESS_KEY_ID: "id",
      AWS_SECRET_ACCESS_KEY: "secret",
    },
    async () => {}
  )

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">>
afterEach(() => fetchSpy.mockRestore())
function answer(...statuses: number[]) {
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async () =>
    new Response(null, { status: statuses.shift() })) as never)
}

test("sends signed bytes with a known length", async () => {
  answer(200)
  const data = new Uint8Array([1, 2])
  await storage().put("o1/f1", data)
  const [url, init] = fetchSpy.mock.calls[0]
  expect(url).toBe("https://storage.advoc8.test/documents/o1/f1")
  expect(init!.body).toBe(data)
  expect(new Headers(init!.headers).get("authorization")).toStartWith("AWS4-HMAC-SHA256")
})

test("tries again when the storage is busy, but not forever", async () => {
  answer(503, 500, 200)
  await storage().get("f")
  expect(fetchSpy).toHaveBeenCalledTimes(3)
  fetchSpy.mockRestore()
  answer(503, 503, 503, 503, 200)
  expect(storage().get("f")).rejects.toThrow("status 503")
})

test("fails at once for anything else; deleting twice is fine", async () => {
  answer(403, 404)
  expect(storage().get("f")).rejects.toThrow("status 403")
  await storage().delete("f")
  expect(fetchSpy).toHaveBeenCalledTimes(2)
})

test("says what is not configured", () => {
  answer()
  expect(() => createStorage({})).toThrow("AWS_ENDPOINT_URL_S3")
})
