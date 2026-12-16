import { ArrowRightIcon } from "lucide-react"
import { DialogDescription } from "@/components/ui/dialog"
import { GithubIcon } from "@/features/landing/components/github-icon"
import { SignupLink } from "@/features/landing/components/signup-link"
import { license, projectUrl } from "@/features/landing/lib/content"

/** Body of the open source dialog, leading on to the signup. */
export function SourceDialogContent() {
  return (
    <div className="pt-[26px]">
      <GithubIcon className="mb-5 size-10 text-heading" />
      <DialogDescription className="mb-[15px] text-[14px] leading-[1.8]">
        advoc8.me ist Open-Source-Software für Rechtsanwaltskanzleien. Den
        Quellcode finden Sie{" "}
        <a
          href={projectUrl}
          target="_blank"
          rel="noreferrer"
          className="text-heading underline underline-offset-4"
        >
          auf GitHub
        </a>
        . Die Software steht unter der{" "}
        <a
          href={license.url}
          target="_blank"
          rel="noreferrer"
          className="text-heading underline underline-offset-4"
        >
          GNU Affero General Public License, Version 3
        </a>{" "}
        ({license.name}).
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
