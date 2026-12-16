import { describe, expect, test } from "bun:test"
import { analyzeText, checkDeadline, hasQuote } from "@/features/ai/lib/analyze-text"
import { MAX_AI_TEXT_LENGTH } from "@/features/ai/types/ai"
import { createFakeAssistant } from "@/tests/assistant"

const text = "Dem Beklagten wird aufgegeben, binnen zwei\nWochen nach Zustellung zu erwidern."
const answer = {
  kind: "deadline" as const,
  title: "Erwidern",
  deadlineType: "court" as const,
  presetId: null,
  statedOn: null,
  time: null,
  eventOn: null,
  amount: 2,
  unit: "weeks" as const,
  legalBasis: null,
  quote: "binnen zwei Wochen nach Zustellung",
}

describe("hasQuote", () => {
  test("ignores line breaks, case and punctuation", () => {
    expect(hasQuote(text, "„Binnen zwei  Wochen, nach Zustellung“")).toBe(true)
  })
  test("notices what isn't there or is too short to tell", () => {
    expect(hasQuote(text, "binnen drei Wochen nach Zustellung")).toBe(false)
    expect(hasQuote(text, "zwei")).toBe(false)
    expect(hasQuote(text, "")).toBe(false)
  })
})

describe("checkDeadline", () => {
  test("keeps a period without a start", () => {
    expect(checkDeadline(answer, text)).toMatchObject({
      amount: 2,
      unit: "weeks",
      eventOn: null,
      statedOn: null,
      isQuoteFound: true,
    })
  })
  test("takes statutory periods from our own list", () => {
    const wrong = { ...answer, presetId: "kschg-4", amount: 6, unit: "months" as const, legalBasis: "§ 1 BGB" }
    expect(checkDeadline(wrong, text)).toMatchObject({
      amount: 3,
      unit: "weeks",
      legalBasis: "§ 4 KSchG",
      deadlineType: "statutory",
    })
  })
  test("drops impossible values but never the suggestion", () => {
    expect(
      checkDeadline(
        {
          ...answer,
          title: " ",
          presetId: "made-up",
          statedOn: "2026-02-30",
          eventOn: "bald",
          time: "25:00",
          amount: 0.5,
          quote: "steht nirgends im Dokument",
        },
        text
      )
    ).toMatchObject({
      title: "Frist prüfen",
      statedOn: null,
      eventOn: null,
      dueTime: "",
      amount: null,
      unit: null,
      isQuoteFound: false,
    })
  })
})

test("analyzeText cuts long texts and says so", async () => {
  const { assistant, requests, answerWith } = createFakeAssistant()
  answerWith({ category: "court", title: "", summary: " Kurz. ", keyPoints: ["", "Punkt"], deadlines: [] })
  const result = await analyzeText(assistant, "Scan", "x".repeat(MAX_AI_TEXT_LENGTH + 1))
  expect(result).toEqual({
    category: "court",
    title: "Scan",
    summary: "Kurz.",
    keyPoints: ["Punkt"],
    deadlines: [],
    isPartial: true,
  })
  expect(requests[0].input.length).toBeLessThan(MAX_AI_TEXT_LENGTH + 200)
})
