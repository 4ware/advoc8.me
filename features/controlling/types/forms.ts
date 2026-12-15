import { z } from "zod"
import { capacityInputSchema, type CapacityInput } from "@/features/controlling/types/controlling"
import { parseMoney, toMoneyInput } from "@/lib/money"

const hoursError = "Bitte geben Sie 0,5 bis 60 Stunden ein, zum Beispiel 38,5."
const costError = "Bitte geben Sie einen Betrag bis 1.000,00 ein, zum Beispiel 65,00."

/** The form holds text; empty means that it isn't known. */
export const capacityFormSchema = z
  .object({
    weeklyHours: z.string().transform((text, ctx) => {
      const value = text.trim().replace(",", ".")
      if (!value) return null
      const minutes = /^\d{1,2}(\.\d{1,2})?$/.test(value) ? Math.round(Number(value) * 60) : 0
      if (minutes >= 30 && minutes <= 3600) return minutes
      ctx.addIssue({ code: "custom", message: hoursError })
      return z.NEVER
    }),
    hourlyCost: z.string().transform((text, ctx) => {
      if (!text.trim()) return null
      const cents = parseMoney(text)
      if (cents !== null && cents <= 1_000_00) return cents
      ctx.addIssue({ code: "custom", message: costError })
      return z.NEVER
    }),
  })
  .transform(({ weeklyHours, hourlyCost }) => ({ weeklyMinutes: weeklyHours, hourlyCost }))
  .pipe(capacityInputSchema)
export type CapacityFormValues = z.input<typeof capacityFormSchema>

export const toCapacityForm = ({ weeklyMinutes, hourlyCost }: CapacityInput): CapacityFormValues => ({
  weeklyHours:
    weeklyMinutes === null
      ? ""
      : (weeklyMinutes / 60).toLocaleString("de-DE", { maximumFractionDigits: 2 }),
  hourlyCost: hourlyCost === null ? "" : toMoneyInput(hourlyCost),
})
