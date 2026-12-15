import { versionFields, type VersionField, type VersionValues } from "@/features/versions/types/version"

/** Lists hold one text per entry, such as all contacts of a client. */
export type SnapshotValues = Partial<Record<VersionField, string | string[] | null>>

/** The entries of the first list that the second one lacks. */
function without(list: string[], other: string[]) {
  const rest = [...other]
  return list.filter((entry) => {
    const index = rest.indexOf(entry)
    if (index < 0) return true
    rest.splice(index, 1)
    return false
  })
}

const toList = (value: string | string[] | null | undefined) =>
  Array.isArray(value) ? value : value ? [value] : []

/** What differs between two states; of lists only the entries that do. */
export function compareValues(before: SnapshotValues, after: SnapshotValues) {
  const changed = { before: {} as VersionValues, after: {} as VersionValues }
  for (const field of versionFields) {
    const [old, next] = [toList(before[field]), toList(after[field])]
    const [removed, added] = [without(old, next), without(next, old)]
    if (removed.length) changed.before[field] = removed.join("\n\n")
    if (added.length) changed.after[field] = added.join("\n\n")
  }
  return changed
}
