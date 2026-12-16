import { expect, test } from "bun:test"
import { toTaskDefaults } from "@/features/ai/lib/suggestion"
import { toLetterMarkup } from "@/features/ai/lib/write-draft"
import type { Suggestion } from "@/features/ai/types/ai"

const suggestion: Suggestion = {
  id: "s1",
  documentId: "d1",
  documentTitle: "Verfügung",
  documentVersion: 1,
  clientId: "",
  clientName: null,
  caseId: "",
  kind: "deadline",
  title: "Verteidigung anzeigen",
  deadlineType: "court",
  legalBasis: "§ 276 Abs. 1 ZPO",
  dueOn: "2026-12-17",
  dueTime: "",
  eventOn: "2026-12-03",
  amount: 2,
  unit: "weeks",
  quote: "binnen zwei Wochen",
  isQuoteFound: true,
  status: "open",
  taskId: null,
  decidedBy: "",
}

test("a period keeps its calculation and source", () => {
  expect(toTaskDefaults(suggestion, "2026-12-04")).toMatchObject({
    kind: "deadline",
    dueOn: "2026-12-17",
    reminderOn: "2026-12-14",
    calculation: { eventOn: "2026-12-03", amount: 2, unit: "weeks", state: "" },
    notes: "KI-Vorschlag aus „Verfügung“, Version 1:\n„binnen zwei Wochen“",
  })
})

test("the reminder isn't in the past while there is time left", () => {
  expect(toTaskDefaults(suggestion, "2026-12-16").reminderOn).toBe("2026-12-16")
})

test("without a start nothing is made up", () => {
  expect(toTaskDefaults({ ...suggestion, eventOn: "", dueOn: "" }, "2026-12-04")).toMatchObject({
    dueOn: "",
    reminderOn: "",
    calculation: null,
  })
})

test("a stated day gets a reminder on a workday a week before", () => {
  const stated = { ...suggestion, eventOn: "", amount: null, unit: null, dueOn: "2026-12-27" }
  expect(toTaskDefaults(stated, "2026-12-04")).toMatchObject({
    reminderOn: "2026-12-18",
    calculation: null,
  })
})

test("an appointment has no reminder of its own", () => {
  expect(toTaskDefaults({ ...suggestion, kind: "appointment" }, "2026-12-04")).toMatchObject({
    kind: "appointment",
    reminderOn: "",
    calculation: null,
  })
})

test("drafts only keep the markup letters know", () => {
  expect(toLetterMarkup("### Betreff\r\n* eins\n• zwei\n**fett**\n")).toBe(
    "# Betreff\n- eins\n- zwei\n**fett**"
  )
})
