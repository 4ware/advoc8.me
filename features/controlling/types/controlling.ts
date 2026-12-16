import { z } from "zod"
import { activities, invoiceKinds } from "@/features/billing/types/billing"
import { legalAreas } from "@/features/cases/types/case"
import { memberPositions } from "@/features/team/types/team"

const day = z.iso.date()
export const rangeSchema = z
  .object({ from: day, to: day })
  .refine(({ from, to }) => from <= to, { path: ["to"], error: "Das Ende liegt vor dem Beginn." })
/** Days, both included. */
export type Range = z.infer<typeof rangeSchema>

// Revenue

const shareSchema = z.object({ key: z.string(), label: z.string(), fees: z.number() })
export type Share = z.infer<typeof shareSchema>
export const revenueSchema = z.object({
  /** Net fees of interim and final invoices, less cancellations. */
  fees: z.number(),
  /** The same a year earlier; null if the period is longer than a year. */
  previousFees: z.number().nullable(),
  /** Payments including VAT, less refunds. */
  received: z.number(),
  /** Net, of advances that no final invoice has deducted yet. As of today. */
  advances: z.number(),
  unit: z.enum(["month", "year"]),
  buckets: z.array(
    z.object({
      /** `2026-03` or `2026`. */
      key: z.string(),
      fees: z.number(),
      received: z.number(),
    })
  ),
  byClient: z.array(shareSchema),
  byArea: z.array(shareSchema),
  byResponsible: z.array(shareSchema),
})
export type Revenue = z.infer<typeof revenueSchema>

// Utilization

export const capacityInputSchema = z.object({
  /** Working time per week; null if the person shouldn't be measured. */
  weeklyMinutes: z.int().min(1).max(60 * 60).nullable(),
  /** What an hour costs the Kanzlei, in whole cents. */
  hourlyCost: z.int().min(0).max(1_000_00).nullable(),
})
export type CapacityInput = z.infer<typeof capacityInputSchema>
export const personSchema = capacityInputSchema.extend({
  /** Null once the account is gone. */
  userId: z.string().nullable(),
  name: z.string(),
  /** Null for people who have left the team. */
  position: z.enum(memberPositions).nullable(),
  minutes: z.number(),
  billableMinutes: z.number(),
  /** Working time up to today; null without weekly hours. */
  targetMinutes: z.number().nullable(),
})
export type Person = z.infer<typeof personSchema>
export const utilizationSchema = z.object({ people: z.array(personSchema) })

// Open invoices

export const ageGroups = ["current", "days30", "days60", "days90", "older"] as const
export type AgeGroup = (typeof ageGroups)[number]
export const ageGroupLabels: Record<AgeGroup, string> = {
  current: "Noch nicht fällig",
  days30: "1–30 Tage überfällig",
  days60: "31–60 Tage überfällig",
  days90: "61–90 Tage überfällig",
  older: "Über 90 Tage überfällig",
}
export const receivablesSchema = z.object({
  open: z.number(),
  overdue: z.number(),
  /** What clients have paid too much, as a positive amount. */
  credit: z.number(),
  byAge: z.array(z.object({ group: z.enum(ageGroups), open: z.number(), count: z.number() })),
  invoices: z.array(
    z.object({
      id: z.string(),
      number: z.string(),
      kind: z.enum(invoiceKinds),
      clientId: z.string(),
      clientName: z.string(),
      caseReference: z.string(),
      dueOn: z.string(),
      daysOverdue: z.number(),
      open: z.number(),
    })
  ),
})
export type Receivables = z.infer<typeof receivablesSchema>

// Cases

export const caseFiguresSchema = z.object({
  caseId: z.string(),
  reference: z.string(),
  title: z.string(),
  clientId: z.string(),
  clientName: z.string(),
  minutes: z.number(),
  billableMinutes: z.number(),
  fees: z.number(),
  /** Null if someone who worked on it has no internal cost. */
  cost: z.number().nullable(),
  /** Billable by the hour, but not on an issued invoice. As of today. */
  unbilled: z.number(),
  /** Net, not yet deducted. As of today. */
  advances: z.number(),
})
export type CaseFigures = z.infer<typeof caseFiguresSchema>
export const casesSchema = z.object({
  cases: z.array(caseFiguresSchema),
  /** Time recorded for clients without a case; in none of the figures above. */
  unassignedMinutes: z.number(),
})

// Statistics

export const statisticsSchema = z.object({
  newClients: z.number(),
  openedCases: z.number(),
  closedCases: z.number(),
  /** As of today. */
  openCases: z.number(),
  /** Of the cases closed in the period. */
  averageCaseDays: z.number().nullable(),
  /** From issuing to the last payment, of invoices paid in full in the period. */
  averagePaymentDays: z.number().nullable(),
  paidInvoices: z.number(),
  byArea: z.array(z.object({ area: z.enum(legalAreas), opened: z.number() })),
  byActivity: z.array(z.object({ activity: z.enum(activities), minutes: z.number() })),
})
export type Statistics = z.infer<typeof statisticsSchema>

export const controllingErrorCodes = ["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND"] as const
export type ControllingErrorCode = (typeof controllingErrorCodes)[number]
export const controllingErrorSchema = z.object({ code: z.enum(controllingErrorCodes) })
