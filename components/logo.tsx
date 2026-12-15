import { cn } from "@/lib/utils"

/**
 * advoc8.me logo: the "a8" mark plus the wordmark.
 *
 * The mark and wordmark can be shown independently via the `wordmark` prop.
 */
export function Logo({
  className,
  wordmark = true,
}: {
  className?: string
  wordmark?: boolean
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-md bg-primary font-mono text-sm font-semibold text-primary-foreground"
      >
        a8
      </span>
      {wordmark ? (
        <span className="font-semibold tracking-tight">advoc8.me</span>
      ) : null}
    </span>
  )
}
