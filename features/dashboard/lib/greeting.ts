const timeZone = "Europe/Berlin"

/** Greeting and date line in German time, whatever the server's time zone. */
export function getGreeting(now: Date) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone }).format(now)
  )
  return {
    greeting:
      hour >= 5 && hour < 11 ? "Guten Morgen" : hour >= 11 && hour < 18 ? "Guten Tag" : "Guten Abend",
    date: new Intl.DateTimeFormat("de-DE", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone,
    }).format(now),
  }
}

/** "Julia Meyer" → "JM" */
export function getInitials(name: string) {
  const parts = name.trim().split(/\s+/)
  return [parts[0], parts.length > 1 ? parts.at(-1) : ""]
    .map((part) => part?.[0]?.toUpperCase() ?? "")
    .join("")
}
