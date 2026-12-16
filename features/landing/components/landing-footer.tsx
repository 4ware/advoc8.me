import { ArrowUpRightIcon } from "lucide-react"
import { Logo } from "@/components/logo"
import { license } from "@/features/landing/lib/content"

export function LandingFooter() {
  return (
    <footer className="mx-[5.2%] mt-[53px] flex items-center justify-between gap-5 border-t py-[30px] max-[760px]:mx-[6%] max-[760px]:mt-[35px] max-[760px]:flex-wrap max-[760px]:gap-4 max-[760px]:py-6">
      <a href="#top" aria-label="advoc8.me zurück nach oben">
        <Logo size="sm" />
      </a>
      <p className="text-[10px] text-muted-foreground max-[760px]:max-w-[135px] max-[760px]:text-[9px]">
        Offene Software. Für eine starke Kanzlei.
      </p>
      <div className="flex items-center gap-6 text-[9px] text-muted-foreground max-[760px]:w-full max-[760px]:justify-between max-[760px]:border-t max-[760px]:pt-[18px]">
        <span>© {new Date().getFullYear()} advoc8.me</span>
        <a
          href={license.url}
          target="_blank"
          rel="noreferrer"
          className="text-heading transition-colors hover:text-secondary-foreground"
        >
          Lizenz: {license.name}
        </a>
        <a
          href="#open-source"
          className="flex items-center gap-[5px] text-heading transition-colors hover:text-secondary-foreground"
        >
          Open Source
          <ArrowUpRightIcon aria-hidden="true" className="size-3" />
        </a>
      </div>
    </footer>
  )
}
