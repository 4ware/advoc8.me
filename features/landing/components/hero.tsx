import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { heroBadges } from "@/features/landing/lib/content"

export function Hero() {
  return (
    <section id="top" className="mx-auto w-full max-w-6xl px-6 py-24 sm:py-32">
      <div className="flex flex-col items-center gap-6 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {heroBadges.map((badge) => (
            <Badge key={badge} variant="secondary">
              {badge}
            </Badge>
          ))}
        </div>
        <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
          Kanzleisoftware. Neu gedacht.
        </p>
        <h1 className="text-balance text-5xl font-semibold tracking-tight sm:text-6xl">
          Mehr Recht.
          <br />
          Weniger Verwaltung.
        </h1>
        <p className="max-w-xl text-pretty text-lg text-muted-foreground">
          Ihr Fokus gehört Ihren Mandanten. Den Rest denken wir einfacher — mit
          der offenen Software für Ihre Kanzlei.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" render={<a href="#demo" />}>
            Demo entdecken
          </Button>
          <Button size="lg" variant="outline" render={<a href="#open-source" />}>
            Open Source kennenlernen
          </Button>
        </div>
      </div>
    </section>
  )
}
