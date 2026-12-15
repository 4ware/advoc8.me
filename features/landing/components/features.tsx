import { ArrowUpRightIcon, CalendarDaysIcon, FolderClosedIcon, UsersIcon } from "lucide-react"
import { DialogButton } from "@/features/landing/components/dialog-button"
import { SectionHeading } from "@/features/landing/components/section-heading"
import { landingFeatures } from "@/features/landing/lib/content"
import { cn } from "@/lib/utils"

const featureStyles = [
  { icon: FolderClosedIcon, tone: "bg-wash text-secondary-foreground" },
  {
    icon: CalendarDaysIcon,
    tone: "bg-[color-mix(in_srgb,var(--accent)_7%,var(--card))] text-accent",
  },
  {
    icon: UsersIcon,
    tone: "bg-[color-mix(in_srgb,var(--heading)_6%,var(--card))] text-heading",
  },
]

/** "Weniger Reibung. Mehr Freiraum." — the three core feature cards. */
export function Features() {
  return (
    <section
      id="funktionen"
      className="mx-[5.2%] pt-[70px] pb-[59px] max-[760px]:mx-[6%] max-[760px]:pt-[43px] max-[760px]:pb-[37px]"
    >
      <div className="flex items-end justify-between gap-[25px] max-[760px]:block">
        <div>
          <SectionHeading
            eyebrow="Weniger Reibung. Mehr Freiraum."
            title={
              <>
                Der Kanzleialltag ist komplex.
                <br />
                Ihre Software muss es nicht sein.
              </>
            }
          />
        </div>
        <p className="pb-1 text-[12px] leading-[1.8] text-muted-foreground max-[1100px]:text-[11px] max-[760px]:mt-[17px] max-[760px]:text-[12px]">
          Vom ersten Mandantengespräch bis zum letzten{" "}
          <br className="max-[760px]:hidden" />
          Dokument: Raum für das, was wirklich zählt.
        </p>
      </div>
      <div className="mt-[33px] grid grid-cols-3 gap-[18px] max-[760px]:mt-[26px] max-[760px]:grid-cols-1 max-[760px]:gap-[13px]">
        {landingFeatures.map((feature, index) => {
          const { icon: Icon, tone } = featureStyles[index] ?? featureStyles[0]
          return (
            <article
              key={feature.id}
              className="relative rounded-[8px] border bg-card px-[25px] pt-[25px] pb-7 transition-colors hover:border-secondary-foreground max-[1100px]:px-[19px] max-[1100px]:py-[22px] max-[760px]:p-[23px]"
            >
              <div className="max-[760px]:flex max-[760px]:gap-4">
                <span
                  aria-hidden="true"
                  className={cn(
                    "mb-[22px] grid size-[47px] shrink-0 place-items-center rounded-[10px] max-[760px]:mb-0 max-[760px]:size-[43px]",
                    tone
                  )}
                >
                  <Icon className="size-6 stroke-[1.5]" />
                </span>
                <div className="max-[760px]:pt-[3px]">
                  <p className="text-[9px] leading-6 tracking-[0.7px] text-muted-foreground max-[760px]:leading-normal">
                    {feature.eyebrow}
                  </p>
                  <h3 className="mt-[9px] mb-3 font-heading text-[17px] font-semibold tracking-[-0.5px] text-heading max-[1100px]:text-[15px] max-[760px]:mt-[7px] max-[760px]:mb-[18px] max-[760px]:pr-[15px] max-[760px]:text-[17px]">
                    {feature.title}
                  </h3>
                </div>
              </div>
              <p className="max-w-[270px] text-[12px] leading-[1.8] text-muted-foreground max-[760px]:max-w-none">
                {feature.description}
              </p>
              <DialogButton
                dialog="demo"
                variant="ghost"
                aria-label={`${feature.eyebrow} in der Vorschau entdecken`}
                className="absolute top-[21px] right-[19px] p-1.5 text-heading hover:translate-y-0 hover:bg-muted max-[760px]:top-[19px] max-[760px]:right-[11px] max-[760px]:p-1.5"
              >
                <ArrowUpRightIcon className="size-[19px]" />
              </DialogButton>
            </article>
          )
        })}
      </div>
      <p className="mt-4 text-[9px] text-muted-foreground max-[760px]:text-[8px] max-[760px]:leading-[1.7]">
        Eine Perspektive auf advoc8.me — die dargestellten Funktionen sind
        illustrative Produktkonzepte.
      </p>
    </section>
  )
}
