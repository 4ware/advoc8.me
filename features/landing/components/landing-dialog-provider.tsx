"use client"

import * as React from "react"
import { XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog"
import { Eyebrow } from "@/features/landing/components/eyebrow"
import { SourceDialogContent } from "@/features/landing/components/source-dialog-content"
import { LandingDialogContext } from "@/features/landing/hooks/use-landing-dialog"
import type { LandingDialog } from "@/features/landing/types/landing"

const headings: Record<LandingDialog, { eyebrow: string; title: string }> = {
  source: {
    eyebrow: "Das offene Projekt",
    title: "Offener Code. Gemeinsame Zukunft.",
  },
}

/** Provides and renders the landing page's dialogs. */
export function LandingDialogProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  // Kept separate from `open` so the content stays put during the close animation.
  const [dialog, setDialog] = React.useState<LandingDialog>("source")

  const context = React.useMemo(
    () => ({
      openDialog: (next: LandingDialog) => {
        setDialog(next)
        setOpen(true)
      },
    }),
    []
  )

  return (
    <LandingDialogContext.Provider value={context}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="block max-h-[92vh] w-[94vw] max-w-[600px] overflow-y-auto rounded-[13px] border bg-background p-[29px] text-foreground shadow-float ring-0 max-[760px]:p-[19px] sm:max-w-[600px]"
        >
          <div className="flex items-start justify-between gap-[15px]">
            <div>
              <Eyebrow>{headings[dialog].eyebrow}</Eyebrow>
              <DialogTitle className="mt-[9px] text-[25px] leading-[1.35] font-semibold tracking-[-1.15px] text-heading max-[760px]:text-[21px] max-[760px]:tracking-[-0.9px]">
                {headings[dialog].title}
              </DialogTitle>
            </div>
            <DialogClose
              render={
                <Button
                  variant="ghost"
                  aria-label="Dialog schließen"
                  className="size-[38px] rounded-full bg-muted p-2 text-heading"
                />
              }
            >
              <XIcon className="size-[22px]" />
            </DialogClose>
          </div>
          <SourceDialogContent />
        </DialogContent>
      </Dialog>
    </LandingDialogContext.Provider>
  )
}
