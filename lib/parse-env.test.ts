import { describe, expect, test } from "bun:test"
import { z } from "zod"
import { parseEnv } from "./parse-env"

const schema = z.object({ TOKEN: z.string({ error: "is missing" }) })

describe("parseEnv", () => {
  test("returns only the declared settings", () => {
    expect(parseEnv(schema, { TOKEN: "a", OTHER: "b" })).toEqual({ TOKEN: "a" })
  })

  test("names the invalid setting", () => {
    expect(() => parseEnv(schema, {})).toThrow("TOKEN is missing")
  })
})
