import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { SectionHeading } from "@/features/landing/components/section-heading"
import { landingFeatures } from "@/features/landing/lib/content"

/** "Weniger Reibung. Mehr FreiRaum." — the three core feature cards. */
export function Features() {
  return (
    <section id="funktionen" className="mx-auto w-full max-w-6xl px-6 py-24">
      <SectionHeading
        eyebrow="Weniger Reibung. Mehr Freiraum."
        title={
          <>
            Der Kanzleialltag ist komplex.
            <br />
            <span className="text-muted-foreground">Ihre Software muss es nicht sein.</span>
          </>
        }
        description="Vom ersten Mandantengespräch bis zum letzten Dokument: Raum für das, was wirklich zählt."
        className="mb-12"
      />
      <div className="grid gap-6 md:grid-cols-3">
        {landingFeatures.map((feature) => (
          <Card key={feature.id}>
            <CardHeader>
              <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
                {feature.eyebrow}
              </p>
              <CardTitle>{feature.title}</CardTitle>
              <CardDescription>{feature.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="ghost"
                size="sm"
                render={<a href="#demo" />}
              >
                {feature.eyebrow} in der Vorschau entdecken
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Eine Perspektive auf advoc8.me — die dargestellten Funktionen sind
        illustrative Produktkonzepte.
      </p>
    </section>
  )
}
