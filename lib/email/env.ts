import { z } from "zod"

const emailEnvSchema = z.object({
  RESEND_API_KEY: z
    .string({ error: "is missing" })
    .startsWith("re_", { error: "must be a Resend key starting with re_" }),
  EMAIL_FROM: z
    .string({ error: "is missing" })
    .includes("@", { error: "must contain an address, e.g. advoc8.me <noreply@advoc8.me>" }),
})

export type EmailEnv = z.infer<typeof emailEnvSchema>

/**
 * Reads the email settings when the first email is sent, not at import time, so
 * builds and pages that never send email work without them.
 */
export function getEmailEnv(
  source: Record<string, string | undefined> = process.env
): EmailEnv {
  const result = emailEnvSchema.safeParse(source)
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join(".")} ${issue.message}`)
      .join("; ")
    throw new Error(`Email is not configured: ${problems}. See .env.example.`)
  }
  return result.data
}
