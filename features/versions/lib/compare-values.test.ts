import { expect, test } from "bun:test"
import { compareValues } from "./compare-values"

test("keeps only what changed", () => {
  expect(
    compareValues(
      { title: "Alt", city: "Berlin", phone: "1", notes: null },
      { title: "Neu", city: "Berlin", phone: "", notes: "Neu" }
    )
  ).toEqual({ before: { title: "Alt", phone: "1" }, after: { title: "Neu", notes: "Neu" } })
  expect(compareValues({ title: "A" }, { title: "A" })).toEqual({ before: {}, after: {} })
})

test("shows only the entries of a list that differ, also among equal ones", () => {
  expect(
    compareValues({ contacts: ["Anna", "Ben", "Cleo"] }, { contacts: ["Anna", "Cleo", "Dana"] })
  ).toEqual({ before: { contacts: "Ben" }, after: { contacts: "Dana" } })
  expect(compareValues({ notes: ["x", "x"] }, { notes: ["x"] }).before).toEqual({ notes: "x" })
})
