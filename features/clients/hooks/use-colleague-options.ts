"use client"

import { useColleagues } from "@/features/clients/hooks/use-clients"

/** Choices for "Zuständig"; keeps the current person even after they left. */
export function useColleagueOptions(currentUserId: string) {
  const { data } = useColleagues()
  const options = [
    { value: "", label: "Nicht zugewiesen" },
    ...(data ?? []).map(({ userId, name }) => ({ value: userId, label: name })),
  ]
  if (currentUserId && !options.some(({ value }) => value === currentUserId)) {
    options.push({
      value: currentUserId,
      label: data ? "Ehemaliges Teammitglied" : "Wird geladen …",
    })
  }
  return options
}
