import { ArrowUpRightIcon } from "lucide-react"
import { CodeWindow } from "@/features/landing/components/code-window"
import { DialogButton } from "@/features/landing/components/dialog-button"
import { GithubIcon } from "@/features/landing/components/github-icon"
import { SectionHeading } from "@/features/landing/components/section-heading"

/** "Offenheit ist kein Extra." — inset navy card with a code window. */
export function OpenSource() {
  return (
    <section
      id="open-source"
      className="relative mx-[5.2%] grid grid-cols-[1.15fr_1fr] gap-[70px] rounded-[10px] bg-navy px-[47px] py-[53px] text-navy-foreground max-[1100px]:gap-[30px] max-[1100px]:px-[30px] max-[1100px]:py-10 max-[760px]:mx-[6%] max-[760px]:grid-cols-1 max-[760px]:gap-[38px] max-[760px]:px-[25px] max-[760px]:pt-8 max-[760px]:pb-[43px]"
    >
      <div>
        <SectionHeading
          dot
          eyebrow="Offenheit ist kein Extra."
          eyebrowClassName="text-[color-mix(in_srgb,var(--navy-foreground)_65%,var(--navy))]"
          titleClassName="my-5 text-[33px] leading-[1.35] text-navy-foreground max-[1100px]:text-[28px] max-[760px]:text-[29px]"
          title={
            <>
              Ihre Kanzlei.
              <br />
              Ihre Möglichkeiten.
              <br />
              <span className="text-secondary-foreground">Kein geschlossenes System.</span>
            </>
          }
        />
        <p className="max-w-[350px] text-[12px] leading-[1.9] text-[color-mix(in_srgb,var(--navy-foreground)_72%,var(--navy))]">
          Gute Software braucht Vertrauen. Deshalb setzen wir auf Open Source —
          auf einsehbaren Code, gemeinsames Weiterdenken und echte Offenheit.
        </p>
        <DialogButton
          dialog="source"
          className="mt-[27px] gap-3 bg-navy-foreground text-[11px] text-navy hover:bg-navy-foreground max-[760px]:gap-3"
        >
          <GithubIcon className="size-[18px]" />
          Das offene Projekt entdecken
          <ArrowUpRightIcon className="size-[17px]" />
        </DialogButton>
      </div>
      <CodeWindow />
    </section>
  )
}
