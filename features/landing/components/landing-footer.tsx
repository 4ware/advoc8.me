import { Logo } from "@/components/logo"
import { Separator } from "@/components/ui/separator"

export function LandingFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row">
        <div className="flex flex-col items-center gap-1 sm:items-start">
          <Logo />
          <p className="text-xs text-muted-foreground">
            Offene Software. Für eine starke Kanzlei.
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <a href="#open-source" className="transition-colors hover:text-foreground">
            Open Source
          </a>
          <Separator orientation="vertical" className="hidden h-4 sm:block" />
          <span>© 2026 advoc8.me</span>
        </div>
      </div>
    </footer>
  )
}
