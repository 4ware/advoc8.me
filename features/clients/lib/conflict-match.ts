import type { ConflictMatch, ConflictSearch, NameRole } from "@/features/clients/types/client"

const ignoredWords = new Set(
  "gmbh mbh ag kg kgaa ohg gbr ug se ev eg co cie partg partgmbb haftungsbeschraenkt und dr prof med jur dipl ing herr frau".split(
    " "
  )
)

/** Comparable words of a name: no case, accents, titles or legal forms. */
export function getNameWords(name: string) {
  const words = name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\be\.\s?([vgk])\b\.?/g, "e$1")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
  const meaningful = words.filter((word) => !ignoredWords.has(word) && word.length > 1)
  return [...new Set(meaningful.length ? meaningful : words)]
}

/** Whether one letter was added, left out, changed or swapped with the next. */
function isTypo(a: string, b: string) {
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false
  let start = 0
  while (start < a.length && a[start] === b[start]) start++
  const [restA, restB] = [a.slice(start), b.slice(start)]
  if (restA.length !== restB.length) {
    return restA.length > restB.length ? restA.slice(1) === restB : restB.slice(1) === restA
  }
  return (
    restA.slice(1) === restB.slice(1) ||
    (restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2))
  )
}

/**
 * Compares two names generously: "Müller" finds "Anna Mueller" and
 * "Müller Bau GmbH". A person looks at every hit, a missed one nobody sees.
 */
export function compareNames(a: string, b: string): "exact" | "similar" | null {
  const [shorter, longer] = [getNameWords(a), getNameWords(b)].sort(
    (x, y) => x.length - y.length
  )
  if (!shorter.length) return null
  if (shorter.length === longer.length && shorter.every((word) => longer.includes(word))) {
    return "exact"
  }
  return shorter.every((word) => longer.some((other) => word === other || isTypo(word, other)))
    ? "similar"
    : null
}

export type KnownName = {
  name: string
  role: NameRole
  clientId: string
  clientName: string
  clientNumber: number
}

/** Hits among all names of the Kanzlei, the ones on opposite sides first. */
export function findConflicts(search: ConflictSearch, known: KnownName[]): ConflictMatch[] {
  const searched = [
    { name: search.clientName, as: "client" as const },
    ...search.opponents.map((name) => ({ name, as: "opponent" as const })),
  ]
  return searched
    .flatMap(({ name, as }) =>
      known.flatMap((entry) => {
        // Two clients may well have the same opponent.
        if (as === "opponent" && entry.role === "opponent") return []
        const result = compareNames(name, entry.name)
        if (!result) return []
        return [
          {
            searchedName: name,
            searchedAs: as,
            matchedName: entry.name,
            matchedAs: entry.role,
            clientId: entry.clientId,
            clientName: entry.clientName,
            clientNumber: entry.clientNumber,
            exact: result === "exact",
            critical: as === "opponent" || entry.role === "opponent",
          },
        ]
      })
    )
    .sort((a, b) => Number(b.critical) - Number(a.critical) || Number(b.exact) - Number(a.exact))
}
