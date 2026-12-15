import { ArrowRightIcon } from "lucide-react"
import { DialogDescription } from "@/components/ui/dialog"
import { GithubIcon } from "@/features/landing/components/github-icon"
import { SignupLink } from "@/features/landing/components/signup-link"

/** Body of the open source dialog, leading on to the signup. */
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
        Ihre Kanzlei können Sie schon jetzt registrieren.
      </p>
      <SignupLink className="mt-2.5">
        Kanzlei registrieren
        <ArrowRightIcon className="size-4" />
      </SignupLink>
    </div>
  )
}
