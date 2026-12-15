import { cn } from "@/lib/utils"

/**
 * Shared section pattern: uppercase eyebrow label, large heading and an
 * optional description. Used by every section on the landing page.
 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  className,
  align = "center",
}: {
  eyebrow: string
  title: React.ReactNode
  description?: React.ReactNode
  className?: string
  align?: "center" | "start"
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3",
        align === "center" ? "items-center text-center" : "items-start text-start",
        className
      )}
    >
      <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
        {eyebrow}
      </p>
      <h2 className="max-w-2xl text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h2>
      {description ? (
        <p className="max-w-xl text-pretty text-muted-foreground">{description}</p>
      ) : null}
    </div>
  )
}
