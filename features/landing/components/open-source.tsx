import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { SectionHeading } from "@/features/landing/components/section-heading"
import { advoc8Principles } from "@/features/landing/lib/content"

/** "Offenheit ist kein Extra." — the open-source section with principles code block. */
export function OpenSource() {
  return (
    <section id="open-source" className="border-y bg-muted/40">
      <div className="mx-auto grid w-full max-w-6xl gap-12 px-6 py-24 lg:grid-cols-2 lg:items-center">
        <SectionHeading
          align="start"
          eyebrow="Offenheit ist kein Extra."
          title={
            <>
              Ihre Kanzlei. Ihre Möglichkeiten.
              <br />
              <span className="text-muted-foreground">Kein geschlossenes System.</span>
            </>
          }
          description="Gute Software braucht Vertrauen. Deshalb setzen wir auf Open Source — auf einsehbaren Code, gemeinsames Weiterdenken und echte Offenheit."
        />
        <div className="flex flex-col gap-6">
          <Button
            variant="outline"
            render={<a href="https://github.com/4ware/advoc8.me" target="_blank" rel="noreferrer" />}
            className="self-start"
          >
            Das offene Projekt entdecken
          </Button>
          <Card>
            <CardHeader>
              <p className="font-mono text-xs text-muted-foreground">
                advoc8 / unsere-prinzipien
              </p>
              <CardTitle className="font-mono text-sm font-normal">
                Open by design
              </CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-muted-foreground">
                <code>{advoc8Principles}</code>
              </pre>
            </CardContent>
            <CardFooter>
              <p className="font-mono text-xs text-muted-foreground">
                Offener Code. Klare Haltung.
              </p>
            </CardFooter>
          </Card>
        </div>
      </div>
    </section>
  )
}
