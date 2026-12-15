import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const logoVariants = cva(
  "inline-flex items-center font-heading font-extrabold whitespace-nowrap text-heading",
  {
    variants: {
      size: {
        default: "gap-[9px] text-[25px] tracking-[-1.1px]",
        sm: "gap-[9px] text-[21px] tracking-[-1.1px]",
        xs: "gap-[5px] text-[17px] tracking-[-0.6px]",
      },
    },
    defaultVariants: { size: "default" },
  }
)

const markVariants = cva(
  "inline-flex shrink-0 items-center justify-center bg-navy text-navy-foreground [&>span]:translate-y-0.5 [&>span]:text-secondary-foreground",
  {
    variants: {
      size: {
        default:
          "h-[34px] w-[33px] rounded-[9px] pr-1.5 text-[24px] tracking-[-5px] [&>span]:text-[22px]",
        sm: "size-7 rounded-[9px] pr-1.5 text-[21px] tracking-[-5px] [&>span]:text-[22px]",
        xs: "size-[23px] rounded-[5px] pr-1 text-[17px] tracking-[-3px] [&>span]:text-[15px]",
      },
    },
    defaultVariants: { size: "default" },
  }
)

/**
 * advoc8.me logo: a navy rounded square with an overlapping "a" and light-blue
 * "8", next to the wordmark "advoc8.me".
 */
export function Logo({
  className,
  size,
  wordmark = true,
}: {
  className?: string
  wordmark?: boolean
} & VariantProps<typeof logoVariants>) {
  return (
    <span className={cn(logoVariants({ size }), className)}>
      <span aria-hidden="true" className={markVariants({ size })}>
        a<span className="inline-block">8</span>
      </span>
      {wordmark ? (
        <span>
          advoc<span className="text-secondary-foreground">8</span>
          <span className="font-medium">.me</span>
        </span>
      ) : null}
    </span>
  )
}
