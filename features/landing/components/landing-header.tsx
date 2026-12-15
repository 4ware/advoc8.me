import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ThemeSwitcher } from "@/components/theme-switcher"

const navLinks = [
  { label: "Funktionen", href: "#funktionen" },
  { label: "Open Source", href: "#open-source" },
  { label: "FAQ", href: "#faq" },
]

export function LandingHeader() {
  return (
    <header className="sticky top-0 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
        <a href="#top" aria-label="advoc8.me Startseite">
          <Logo />
        </a>
        <nav aria-label="Hauptnavigation" className="hidden items-center gap-6 md:flex">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <ThemeSwitcher />
          <Button render={<a href="#demo" />}>Demo entdecken</Button>
        </div>
      </div>
      <Separator />
    </header>
  )
}
