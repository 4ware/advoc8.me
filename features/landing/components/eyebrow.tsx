import { cn } from "@/lib/utils"

/** Small uppercase label above headings, optionally led by a red dot. */
export function Eyebrow({
  children,
  dot = false,
  className,
}: {
  children: React.ReactNode
  dot?: boolean
  className?: string
}) {
  return (
    <p
      className={cn(
        "flex items-center gap-[9px] text-[10px] font-bold tracking-[1.7px] text-heading uppercase max-[760px]:text-[9px] max-[760px]:tracking-[1.3px]",
        className
      )}
    >
      {dot ? (
        <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-accent" />
      ) : null}
      {children}
    </p>
  )
}
