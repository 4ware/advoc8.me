import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { SectionHeading } from "@/features/landing/components/section-heading"
import { landingFaqs } from "@/features/landing/lib/content"

/** "Gut zu wissen" — frequently asked questions. */
export function Faq() {
  return (
    <section id="faq" className="mx-auto w-full max-w-3xl px-6 py-24">
      <SectionHeading
        eyebrow="Gut zu wissen"
        title={
          <>
            Offene Fragen?
            <br />
            <span className="text-muted-foreground">Offene Antworten.</span>
          </>
        }
        description="Das Wichtigste zu advoc8.me auf einen Blick."
        className="mb-12"
      />
      <Accordion defaultValue={["faq-0"]}>
        {landingFaqs.map((faq, index) => (
          <AccordionItem key={faq.question} value={`faq-${index}`}>
            <AccordionTrigger>{faq.question}</AccordionTrigger>
            <AccordionContent>{faq.answer}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  )
}
