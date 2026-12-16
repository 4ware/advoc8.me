import type { Suggestion } from "@/features/ai/types/ai"
import {
  calculateDeadline,
  suggestReminder,
  type Calculation,
} from "@/features/tasks/lib/deadline-calculator"
import { isWorkday } from "@/features/tasks/lib/holidays"
import type { TaskInput } from "@/features/tasks/types/task"
import { addDays } from "@/lib/day"

type Dates = Pick<Suggestion, "eventOn" | "amount" | "unit">

/** The period, once its start is known. Holidays of a state are up to the user. */
export const getCalculation = ({ eventOn, amount, unit }: Dates): Calculation | null =>
  eventOn && amount && unit ? { eventOn, amount, unit, state: "" } : null

/** What the form for a new deadline starts with; a person checks and saves it. */
export function toTaskDefaults(
  suggestion: Suggestion,
  today: string
): Omit<TaskInput, "assigneeUserId" | "clientId" | "caseId"> {
  const isDeadline = suggestion.kind === "deadline"
  const calculation = isDeadline ? getCalculation(suggestion) : null
  const { dueOn } = suggestion
  let reminderOn = ""
  if (isDeadline && dueOn) {
    if (calculation && calculateDeadline(calculation).dueOn === dueOn) {
      reminderOn = suggestReminder(calculation, dueOn)
    } else {
      reminderOn = addDays(dueOn, -7)
      while (!isWorkday(reminderOn, "")) reminderOn = addDays(reminderOn, -1)
    }
    // For short notice the last chance to be reminded is today.
    if (reminderOn < today && dueOn >= today) reminderOn = today
  }
  return {
    kind: suggestion.kind,
    title: suggestion.title,
    notes: `KI-Vorschlag aus „${suggestion.documentTitle}“, Version ${suggestion.documentVersion}${
      suggestion.quote ? `:\n„${suggestion.quote}“` : ""
    }`,
    dueOn,
    dueTime: suggestion.dueTime,
    deadlineType: suggestion.deadlineType,
    legalBasis: suggestion.legalBasis,
    reminderOn,
    calculation,
  }
}
