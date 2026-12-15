import { expect, test } from "bun:test"
import { describeChange } from "@/features/controlling/lib/describe"
import {
  addUp,
  getAgeGroup,
  getFeesPerHour,
  getResult,
  groupByClient,
} from "@/features/controlling/lib/figures"

const row = (more: object = {}) => ({
  caseId: "k1",
  reference: "1/26",
  title: "Nordbau",
  clientId: "c1",
  clientName: "Schmidt",
  minutes: 60,
  billableMinutes: 30,
  fees: 300_00,
  cost: 80_00 as number | null,
  unbilled: 0,
  advances: 0,
  ...more,
})

test("adds up the cases of a client", () => {
  const [first, second] = groupByClient([row(), row({ caseId: "k2" }), row({ clientId: "c2" })])
  expect(first).toMatchObject({ clientId: "c1", caseCount: 2, minutes: 120, fees: 600_00, cost: 160_00 })
  expect(second).toMatchObject({ clientId: "c2", caseCount: 1 })
})

test("knows no result if a cost is missing", () => {
  expect(getResult(addUp([row(), row()]))).toBe(440_00)
  expect(getResult(addUp([row(), row({ cost: null })]))).toBeNull()
  expect(getFeesPerHour(row({ minutes: 90 }))).toBe(200_00)
  expect(getFeesPerHour(row({ minutes: 0 }))).toBeNull()
})

test("sorts by how long an invoice is overdue", () => {
  expect([0, 1, 30, 31, 60, 61, 90, 91].map(getAgeGroup)).toEqual([
    "current", "days30", "days30", "days60", "days60", "days90", "days90", "older",
  ])
})

test("compares with the year before", () => {
  expect(describeChange(150, 100)).toBe("50 % mehr als im Vorjahreszeitraum")
  expect(describeChange(50, 100)).toBe("50 % weniger als im Vorjahreszeitraum")
  expect(describeChange(100, 100)).toBe("Wie im Vorjahreszeitraum")
  expect(describeChange(100, 0)).toBe("Im Vorjahreszeitraum kein Umsatz")
  expect(describeChange(100, null)).toBeNull()
})
