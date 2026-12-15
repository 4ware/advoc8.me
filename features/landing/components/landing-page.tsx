import { LandingDialogProvider } from "@/features/landing/components/landing-dialog-provider"
import { LandingHeader } from "@/features/landing/components/landing-header"
import { Hero } from "@/features/landing/components/hero"
import { Values } from "@/features/landing/components/values"
import { Features } from "@/features/landing/components/features"
import { OpenSource } from "@/features/landing/components/open-source"
import { Faq } from "@/features/landing/components/faq"
import { FinalCta } from "@/features/landing/components/final-cta"
import { LandingFooter } from "@/features/landing/components/landing-footer"

/** The advoc8.me landing page, composed of its section components. */
export function LandingPage() {
  return (
    <LandingDialogProvider>
      {/* Clips the hero preview, which deliberately bleeds off the right edge;
          isolated so its layers never stack above the dialogs. */}
      <div id="top" className="isolate mx-auto max-w-[1800px] overflow-hidden">
        <LandingHeader />
        <main>
          <Hero />
          <Values />
          <Features />
          <OpenSource />
          <Faq />
          <FinalCta />
        </main>
        <LandingFooter />
      </div>
    </LandingDialogProvider>
  )
}
