import { describe, expect, test } from "bun:test"
import { compareNames, findConflicts, type KnownName } from "./conflict-match"

describe("compareNames", () => {
  test.each([
    ["Anna Müller", "anna mueller", "exact"],
    ["Müller, Anna", "Dr. Anna Müller", "exact"],
    ["Müller Bau GmbH", "Müller Bau AG", "exact"],
    ["Weber & Söhne GmbH & Co. KG", "Weber Soehne", "exact"],
    ["René Straße", "Rene Strasse", "exact"],
    ["Kulturverein e.V.", "Kulturverein", "exact"],
    ["Müller", "Anna Müller", "similar"],
    ["Anna Schmidt", "Anna Schmitd", "similar"],
    ["Anna Schmidt", "Anna Schmid", "similar"],
    ["Anna Schmidt", "Peter Schmidt", null],
    ["Anna Maier", "Hanna Meier", null],
    ["", "Anna", null],
    ["  ", "", null],
  ] as const)("%s and %s: %p", (a, b, expected) => {
    expect(compareNames(a, b)).toBe(expected)
    expect(compareNames(b, a)).toBe(expected)
  })

  test("still compares names that consist of ignored words only", () => {
    expect(compareNames("SE AG", "SE AG")).toBe("exact")
  })
})

describe("findConflicts", () => {
  const known = (name: string, role: KnownName["role"]): KnownName => ({
    name,
    role,
    clientId: "c1",
    clientName: "Nordbau GmbH",
    clientNumber: 1,
  })

  test("marks hits on opposite sides as critical and lists them first", () => {
    const matches = findConflicts({ clientName: "Anna Vogt", opponents: ["Nordbau"] }, [
      known("Anna Vogt", "contact"),
      known("Nordbau GmbH", "client"),
      known("Anna Vogt", "opponent"),
    ])
    expect(matches.map(({ matchedName, matchedAs, critical }) => [matchedName, matchedAs, critical])).toEqual([
      ["Anna Vogt", "opponent", true],
      ["Nordbau GmbH", "client", true],
      ["Anna Vogt", "contact", false],
    ])
  })

  test("two clients may have the same opponent", () => {
    expect(
      findConflicts({ clientName: "Neu", opponents: ["Nordbau"] }, [known("Nordbau", "opponent")])
    ).toEqual([])
  })
})
