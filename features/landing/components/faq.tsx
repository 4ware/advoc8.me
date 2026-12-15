import { CircleQuestionMarkIcon, PlusIcon } from "lucide-react"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { SectionHeading } from "@/features/landing/components/section-heading"
import { landingFaqs } from "@/features/landing/lib/content"

/** "Gut zu wissen" — two-column FAQ with the accordion on the right. */
export function Faq() {
  return (
    <section
      id="faq"
      className="mx-[5.2%] grid grid-cols-[1fr_1.5fr] gap-[70px] py-20 max-[760px]:mx-[6%] max-[760px]:grid-cols-1 max-[760px]:gap-[27px] max-[760px]:py-12"
    >
      <div>
        <SectionHeading
          eyebrow="Gut zu wissen"
          titleClassName="my-[18px] max-[760px]:mt-[15px]"
          title={
            <>
              Offene Fragen?
              <br />
              Offene Antworten.
            </>
          }
        />
        <p className="text-[12px] leading-[1.8] text-muted-foreground">
          Das Wichtigste zu advoc8.me <br className="max-[760px]:hidden" />
          auf einen Blick.
        </p>
        <CircleQuestionMarkIcon
          aria-hidden="true"
          className="mt-[23px] size-[29px] stroke-[1.2px] text-secondary-foreground max-[760px]:hidden"
        />
      </div>
      <Accordion className="pt-[3px]">
        {landingFaqs.map((faq, index) => (
          <AccordionItem
            key={faq.question}
            value={`faq-${index}`}
            className="border-b first:border-t"
          >
            <AccordionTrigger className="items-center gap-5 border-0 py-[23px] text-[13px] leading-normal text-heading hover:no-underline max-[760px]:py-5 max-[760px]:text-[12px] **:data-[slot=accordion-trigger-icon]:hidden!">
              {faq.question}
              <PlusIcon
                aria-hidden="true"
                className="size-[19px] shrink-0 transition-transform group-aria-expanded/accordion-trigger:rotate-45 motion-reduce:transition-none"
              />
            </AccordionTrigger>
            <AccordionContent className="pr-[26px] pb-5 text-[12px] leading-[1.9] text-muted-foreground">
              {faq.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}
