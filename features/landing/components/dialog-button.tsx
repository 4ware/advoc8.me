"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { useLandingDialog } from "@/features/landing/hooks/use-landing-dialog"
import { ctaClassName } from "@/features/landing/lib/cta-class-name"
import type { LandingDialog } from "@/features/landing/types/landing"
import { cn } from "@/lib/utils"

/** Call-to-action button that opens one of the landing page's dialogs. */
export function DialogButton({
  dialog,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "onClick" | "className"> & {
  dialog: LandingDialog
  className?: string
}) {
  const { openDialog } = useLandingDialog()
  return (
    <Button
      aria-haspopup="dialog"
      onClick={() => openDialog(dialog)}
      className={cn(
        ctaClassName,
        className
      )}
      {...props}
    />
  )
}
