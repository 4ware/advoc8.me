import type { Assistant, AssistantRequest } from "@/features/ai/lib/assistant"

/** Answers with what a test has prepared and keeps what it was asked. */
export function createFakeAssistant() {
  const requests: Array<AssistantRequest<unknown>> = []
  let answer: unknown
  const assistant: Assistant = {
    model: "test-model",
    async ask(request) {
      requests.push(request)
      if (answer instanceof Error) throw answer
      return request.answer.parse(answer)
    },
  }
  return {
    assistant,
    requests,
    answerWith: (value: unknown) => {
      answer = value
    },
  }
}
