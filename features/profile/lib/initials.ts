/** "Julia Meyer" → "JM" */
export function getInitials(name: string) {
  const parts = name.trim().split(/\s+/)
  return [parts[0], parts.length > 1 ? parts.at(-1) : ""]
    .map((part) => part?.[0]?.toUpperCase() ?? "")
    .join("")
}
