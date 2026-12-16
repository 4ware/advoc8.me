import { Mistral } from "@mistralai/mistralai"
import { z } from "zod"
import { AiError } from "@/features/ai/lib/ai-error"

/** Pinned, so that answers don't change unnoticed with an alias. */
const MODEL = "mistral-medium-2604"
const TIMEOUT_MS = 90_000

export type AssistantRequest<T> = {
  /** Name of the answer's format. */
  name: string
  instructions: string
  input: string
  answer: z.ZodType<T>
}
export type Assistant = {
  model: string
  ask: <T>(request: AssistantRequest<T>) => Promise<T>
}

/**
 * Mistral, always through its EU endpoint: the default one makes no promise
 * about where data is processed.
 */
export function createMistralAssistant(apiKey: string): Assistant {
  const mistral = new Mistral({ apiKey, server: "eu" })
  return {
    model: MODEL,
    async ask({ name, instructions, input, answer }) {
      let content: unknown
      try {
        const response = await mistral.chat.complete(
          {
            model: MODEL,
            temperature: 0.1,
            messages: [
              { role: "system", content: instructions },
              { role: "user", content: input },
            ],
            responseFormat: {
              type: "json_schema",
              jsonSchema: {
                name,
                strict: true,
                schemaDefinition: z.toJSONSchema(answer) as Record<string, unknown>,
              },
            },
          },
          { timeoutMs: TIMEOUT_MS }
        )
        content = response.choices[0]?.message?.content
      } catch (error) {
        // Only the status: the error itself also holds the request.
        const status = error instanceof Error && "statusCode" in error ? error.statusCode : "none"
        console.error(`AI request "${name}" failed, status ${status}`)
        throw new AiError("SERVICE_UNAVAILABLE")
      }
      try {
        return answer.parse(JSON.parse(String(content)))
      } catch {
        // Cut off or in another form; its content doesn't belong in a server log.
        console.error(`AI request "${name}" got an answer that can't be read`)
        throw new AiError("SERVICE_UNAVAILABLE")
      }
    },
  }
}

let override: Assistant | null | undefined

/** For tests, which never call the real service. */
export function setAssistantForTesting(assistant: Assistant | null | undefined) {
  override = assistant
}

/** Null as long as the server has no key. */
export function getAssistant(): Assistant | null {
  if (override !== undefined) return override
  const apiKey = process.env.MISTRAL_API_KEY?.trim()
  return apiKey ? createMistralAssistant(apiKey) : null
}
