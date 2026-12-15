import { z } from "zod"

/**
 * Validates environment variables with a zod schema. Call it when a setting is
 * first needed, not at import time, so `next build` works without secrets.
 */
export function parseEnv<T extends z.ZodType>(
  schema: T,
  source: Record<string, string | undefined> = process.env
): z.infer<T> {
  const result = schema.safeParse(source)
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join(".")} ${issue.message}`)
      .join("; ")
    throw new Error(`Invalid environment: ${problems}. See .env.example.`)
  }
  return result.data
}
