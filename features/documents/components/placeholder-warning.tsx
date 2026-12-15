import { FormMessage } from "@/components/form/form-message"
import { findPlaceholders } from "@/features/documents/lib/placeholders"

/** Names the gaps that are left in a text. */
export function PlaceholderWarning({ content }: { content: string }) {
  const open = findPlaceholders(content)
  return open.length ? (
    <FormMessage>Bitte noch ersetzen: {open.join(", ")}</FormMessage>
  ) : null
}
