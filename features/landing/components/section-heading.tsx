import { Eyebrow } from "@/features/landing/components/eyebrow"
import { cn } from "@/lib/utils"

/** Shared section pattern: eyebrow label above a large navy heading. */
export function SectionHeading({
  eyebrow,
  title,
  dot,
  eyebrowClassName,
  titleClassName,
}: {
  eyebrow: string
  title: React.ReactNode
  dot?: boolean
  eyebrowClassName?: string
  titleClassName?: string
}) {
  return (
    <>
      <Eyebrow dot={dot} className={eyebrowClassName}>
        {eyebrow}
      </Eyebrow>
      <h2
        className={cn(
          "mt-[15px] font-heading text-[30px] leading-[1.35] font-semibold tracking-[-1.15px] text-heading max-[760px]:text-[26px] max-[760px]:tracking-[-0.9px]",
          titleClassName
        )}
      >
        {title}
      </h2>
    </>
  )
}
