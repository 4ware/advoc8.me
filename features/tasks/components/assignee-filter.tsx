"use client"

import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { useColleagues } from "@/features/clients/hooks/use-clients"

/** Everyone, one person, or what nobody is responsible for. */
export function AssigneeFilter({
  value,
  currentUserId,
  onChange,
}: {
  value: string
  currentUserId: string
  onChange: (value: string) => void
}) {
  const colleagues = useColleagues()
  return (
    <NativeSelect
      aria-label="Nach Person filtern"
      className="h-10 bg-card"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <NativeSelectOption value="">Ganze Kanzlei</NativeSelectOption>
      <NativeSelectOption value={currentUserId}>Nur meine</NativeSelectOption>
      {(colleagues.data ?? [])
        .filter(({ userId }) => userId !== currentUserId)
        .map(({ userId, name }) => (
          <NativeSelectOption key={userId} value={userId}>
            {name}
          </NativeSelectOption>
        ))}
      <NativeSelectOption value="none">Nicht zugewiesen</NativeSelectOption>
    </NativeSelect>
  )
}
