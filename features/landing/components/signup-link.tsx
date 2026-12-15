import type * as React from "react"
import type { VariantProps } from "class-variance-authority"
import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"
import { ctaClassName } from "@/features/landing/lib/cta-class-name"
import { cn } from "@/lib/utils"

/** The landing page's main call to action; leads to the signup. */
export function SignupLink({
  variant,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href"> &
  Pick<VariantProps<typeof buttonVariants>, "variant">) {
  return (
    <Link
      href="/signup"
      className={cn(buttonVariants({ variant }), ctaClassName, className)}
      {...props}
    />
  )
}
