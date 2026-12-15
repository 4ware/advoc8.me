"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { useLandingDialog } from "@/features/landing/hooks/use-landing-dialog"
import type { LandingDialog } from "@/features/landing/types/landing"
import { cn } from "@/lib/utils"

/** The landing page's call-to-action button; opens one of its dialogs. */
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
        "h-auto gap-6 rounded-[6px] border-0 px-[19px] py-[15px] text-[12px] leading-normal font-semibold hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--primary)_85%,var(--secondary-foreground))] motion-reduce:transition-none max-[760px]:gap-[15px] max-[760px]:px-[15px] max-[760px]:py-3.5 max-[760px]:text-[11px]",
        className
      )}
      {...props}
    />
  )
}
