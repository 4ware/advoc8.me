import { ArrowUpRightIcon } from "lucide-react"
import { DialogButton } from "@/features/landing/components/dialog-button"
import { SectionHeading } from "@/features/landing/components/section-heading"

/** "Mehr Zeit für das Wesentliche." — inset wash CTA card. */
export function FinalCta() {
  return (
    <section className="mx-[5.2%] flex items-center justify-between gap-6 rounded-[9px] bg-wash px-[43px] py-[38px] max-[760px]:mx-[6%] max-[760px]:flex-col max-[760px]:items-start max-[760px]:px-6 max-[760px]:py-7">
      <div>
        <SectionHeading
          eyebrow="Mehr Zeit für das Wesentliche."
          eyebrowClassName="text-[9px]"
          titleClassName="mt-3.5 max-[760px]:text-[28px]"
          title={
            <>
              Ein guter Kanzleitag
              <br />
              beginnt mit Klarheit.
            </>
          }
        />
      </div>
      <div>
        <DialogButton dialog="demo">
          advoc8.me entdecken
          <ArrowUpRightIcon className="size-[18px]" />
        </DialogButton>
        <p className="mt-[13px] text-center text-[10px] text-muted-foreground max-[760px]:text-left">
          Ein erster Blick. Eine neue Perspektive.
        </p>
      </div>
    </section>
  )
}
