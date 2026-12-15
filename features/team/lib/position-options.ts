import { memberPositions, positionLabels } from "@/features/team/types/team"

export const positionOptions = memberPositions.map((value) => ({
  value,
  label: positionLabels[value],
}))
