import { ArrowRightIcon, ArrowUpRightIcon, CheckIcon } from "lucide-react"
import { DialogButton } from "@/features/landing/components/dialog-button"
import { Eyebrow } from "@/features/landing/components/eyebrow"
import { GithubIcon } from "@/features/landing/components/github-icon"
import { HeroVisual } from "@/features/landing/components/hero-visual"
import { heroBadges } from "@/features/landing/lib/content"

/** Two-column hero: copy on the left, oversized product preview on the right. */
export function Hero() {
  return (
    <section className="relative grid min-h-[621px] grid-cols-[46%_54%] pt-[70px] pb-16 pl-[5.2%] min-[1440px]:min-h-[710px] min-[1440px]:py-[85px] max-[1100px]:grid-cols-[44%_56%] max-[760px]:flex max-[760px]:min-h-0 max-[760px]:flex-col max-[760px]:px-[6%] max-[760px]:pt-11 max-[760px]:pb-[30px]">
      <div className="relative z-2">
        <Eyebrow dot>Kanzleisoftware. Neu gedacht.</Eyebrow>
        <h1 className="mt-6 font-heading text-[clamp(52px,5.45vw,81px)] leading-[1.08] font-semibold tracking-[-3.6px] text-heading max-[1100px]:text-[59px] max-[760px]:mt-[22px] max-[760px]:text-[60px] max-[760px]:leading-[1.09] max-[760px]:tracking-[-3px] max-[400px]:text-[53px]">
          Mehr Recht.
          <br />
          Weniger
          <br />
          <span className="text-secondary-foreground">Verwaltung.</span>
        </h1>
        <p className="mt-[25px] text-[15px] leading-[1.8] text-muted-foreground min-[1440px]:text-[17px] max-[1100px]:text-[13px] max-[760px]:mt-[23px] max-[760px]:text-[14px]">
          Ihr Fokus gehört Ihren Mandanten.
          <br />
          Den Rest denken wir einfacher. Mit der offenen{" "}
          <br className="max-[760px]:hidden" />
          Software für Ihre Kanzlei.
        </p>
        <div className="mt-[30px] flex items-center gap-[21px] min-[1440px]:gap-[25px] max-[1100px]:flex-col max-[1100px]:items-start max-[1100px]:gap-[17px] max-[760px]:mt-[25px] max-[760px]:flex-row max-[760px]:items-center max-[760px]:gap-[18px] max-[400px]:gap-3">
          <DialogButton dialog="demo">
            Demo entdecken
            <ArrowUpRightIcon className="size-[17px]" />
          </DialogButton>
          <a
            href="#open-source"
            className="flex items-center gap-2 text-[10px] font-semibold text-heading min-[1440px]:text-[12px] max-[760px]:max-w-[135px] max-[760px]:flex-wrap max-[760px]:gap-[5px] max-[760px]:text-[9px]"
          >
            <GithubIcon className="size-[18px] shrink-0" />
            Open Source kennenlernen
            <ArrowRightIcon
              aria-hidden="true"
              className="size-[15px] shrink-0 max-[760px]:hidden"
            />
          </a>
        </div>
        <div className="mt-[22px] flex gap-[18px] text-[10px] text-muted-foreground min-[1440px]:text-[11px] max-[760px]:mt-5 max-[760px]:gap-[15px] max-[760px]:text-[9px] max-[400px]:gap-2.5 max-[400px]:text-[8px]">
          {heroBadges.map((badge) => (
            <span key={badge} className="flex items-center gap-[5px]">
              <CheckIcon
                aria-hidden="true"
                className="size-[13px] shrink-0 text-secondary-foreground"
              />
              {badge}
            </span>
          ))}
        </div>
      </div>
      <HeroVisual />
    </section>
  )
}
