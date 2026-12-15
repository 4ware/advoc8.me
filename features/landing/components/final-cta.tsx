import { Button } from "@/components/ui/button"
import { SectionHeading } from "@/features/landing/components/section-heading"

/** "Mehr Zeit für das Wesentliche." — final call to action. */
export function FinalCta() {
  return (
    <section className="border-t bg-muted/40">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-6 px-6 py-24 text-center">
        <SectionHeading
          eyebrow="Mehr Zeit für das Wesentliche."
          title={
            <>
              Ein guter Kanzleitag
              <br />
              <span className="text-muted-foreground">beginnt mit Klarheit.</span>
            </>
          }
          description="Ein erster Blick. Eine neue Perspektive."
        />
        <Button size="lg" render={<a href="#demo" />}>
          advoc8.me entdecken
        </Button>
      </div>
    </section>
  )
}
