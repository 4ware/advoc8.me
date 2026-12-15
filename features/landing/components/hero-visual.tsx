import { CheckIcon, SparklesIcon } from "lucide-react"
import { PreviewDashboard } from "@/features/landing/components/preview/preview-dashboard"

/** The product preview on its orbit and dot-grid backdrop, with a floating note. */
export function HeroVisual() {
  return (
    <div className="relative w-[107%] self-center pt-7 min-[1440px]:pl-5 max-[1100px]:w-[115%] max-[1100px]:origin-left max-[1100px]:scale-[.88] max-[760px]:mt-[5px] max-[760px]:w-full max-[760px]:scale-none max-[760px]:self-start max-[760px]:pt-[53px] max-[760px]:pb-3.5 max-[400px]:pb-5">
      <div
        aria-hidden="true"
        className="absolute -top-[94px] -left-2 size-[610px] bg-[radial-gradient(circle,color-mix(in_srgb,var(--secondary-foreground)_10%,var(--background))_0%,color-mix(in_srgb,var(--secondary-foreground)_5%,var(--background))_61%,transparent_62%)] max-[760px]:-top-[3px] max-[760px]:-left-[60px] max-[760px]:size-[490px]"
      />
      <div
        aria-hidden="true"
        className="absolute -top-[34px] right-0 -bottom-10 -left-[55px] bg-[radial-gradient(color-mix(in_srgb,var(--secondary-foreground)_26%,transparent)_1px,transparent_1px)] mask-[radial-gradient(transparent_35%,black_56%,transparent_73%)] bg-size-[17px_17px]"
      />
      <p className="relative mb-3.5 ml-[18px] flex items-center gap-[7px] text-[8px] font-semibold tracking-[1.6px] text-muted-foreground uppercase max-[760px]:ml-0 max-[760px]:text-[7px] max-[760px]:tracking-[1.2px]">
        <span aria-hidden="true" className="size-[5px] rounded-full bg-secondary-foreground" />
        Ein klarer Blick auf Ihre Kanzlei
      </p>
      <PreviewDashboard className="max-[760px]:-mb-[129px] max-[760px]:w-[590px] max-[760px]:origin-top-left max-[760px]:scale-[.72] max-[400px]:-mb-[180px] max-[400px]:scale-[.61]" />
      <div className="absolute bottom-2.5 -left-[38px] flex items-center gap-2.5 rounded-[7px] border bg-card px-4 py-[13px] shadow-float min-[1440px]:bottom-3.5 min-[1440px]:-left-[18px] max-[760px]:bottom-[21px] max-[760px]:left-2 max-[760px]:gap-[7px] max-[760px]:px-3 max-[760px]:py-2.5 max-[400px]:bottom-[29px]">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-wash text-secondary-foreground max-[760px]:size-[27px]"
        >
          <CheckIcon className="size-4" />
        </span>
        <div>
          <p className="text-[10px] font-semibold text-heading max-[760px]:text-[8px]">
            Mehr Überblick. Weniger Aufwand.
          </p>
          <p className="mt-[3px] text-[8px] text-muted-foreground max-[760px]:text-[7px]">
            So fühlt sich ein guter Arbeitstag an.
          </p>
        </div>
        <SparklesIcon
          aria-hidden="true"
          className="ml-3 size-[15px] shrink-0 text-secondary-foreground"
        />
      </div>
      <p className="mt-[27px] ml-[55%] flex items-center gap-2.5 text-[9px] whitespace-nowrap text-muted-foreground max-[760px]:mt-[23px] max-[760px]:ml-[56%] max-[760px]:text-[7px] max-[400px]:ml-[52%] max-[400px]:text-[6px]">
        <span
          aria-hidden="true"
          className="h-px w-7 bg-secondary-foreground max-[760px]:w-[17px]"
        />
        Ihre Kanzlei. Nur einfacher.
      </p>
    </div>
  )
}
