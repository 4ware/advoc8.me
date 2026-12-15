import { ArrowRightIcon } from "lucide-react"
import { DialogDescription } from "@/components/ui/dialog"
import { DialogButton } from "@/features/landing/components/dialog-button"
import { GithubIcon } from "@/features/landing/components/github-icon"

/** Body of the open source dialog, leading on to the product preview. */
export function SourceDialogContent() {
  return (
    <div className="pt-[26px]">
      <GithubIcon className="mb-5 size-10 text-heading" />
      <DialogDescription className="mb-[15px] text-[14px] leading-[1.8]">
        advoc8.me ist als Open-Source-SaaS für Rechtsanwaltskanzleien gedacht.
        Der öffentliche Projektlink und die Informationen zur Lizenz werden hier
        ergänzt.
      </DialogDescription>
      <p className="mb-[15px] text-[14px] leading-[1.8] text-muted-foreground">
        Bis dahin entdecken Sie unsere Idee für einen übersichtlichen
        Kanzleialltag in der Produktvorschau.
      </p>
      <DialogButton dialog="demo" className="mt-2.5">
        Produktvorschau ansehen
        <ArrowRightIcon className="size-4" />
      </DialogButton>
    </div>
  )
}
