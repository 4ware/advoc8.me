const timeZone = "Europe/Berlin"
const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone })
const dateTimeFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone,
})

/** A point in time in milliseconds, or a day as `YYYY-MM-DD`. */
export const formatDate = (value: number | string) => dateFormat.format(new Date(value))
export const formatDateTime = (value: number) => dateTimeFormat.format(value)
