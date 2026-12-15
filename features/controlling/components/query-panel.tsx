import type { UseQueryResult } from "@tanstack/react-query"
import { FormMessage } from "@/components/form/form-message"
import { getControllingErrorMessage } from "@/features/controlling/lib/controlling-error"

/** Shows figures only when they are right: never old ones next to an error. */
export function QueryContent<T>({
  query: { data, error, isPlaceholderData },
  children,
}: {
  query: UseQueryResult<T>
  children: (data: T) => React.ReactNode
}) {
  if (error) return <FormMessage>{getControllingErrorMessage(error)}</FormMessage>
  if (!data) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Zahlen werden geladen …
      </p>
    )
  }
  // Still those of the last period.
  return (
    <div
      aria-busy={isPlaceholderData}
      className="flex flex-col gap-5 transition-opacity aria-busy:opacity-50"
    >
      {children(data)}
    </div>
  )
}
