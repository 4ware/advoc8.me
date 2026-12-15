import {
  channelLabels,
  clientTypeLabels,
  contactRoleLabels,
  directionLabels,
} from "@/features/clients/types/client"

const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }))

export const clientTypeOptions = toOptions(clientTypeLabels)
export const contactRoleOptions = toOptions(contactRoleLabels)
export const channelOptions = toOptions(channelLabels)
export const directionOptions = toOptions(directionLabels)

/** One name per line, as typed into a text area. */
export const splitNames = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
