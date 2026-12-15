"use client"

import * as React from "react"
import { ArrowUpRightIcon, MenuIcon, XIcon } from "lucide-react"
import { Logo } from "@/components/logo"
import { ThemeSwitcher } from "@/components/theme-switcher"
import { Button } from "@/components/ui/button"
import { DialogButton } from "@/features/landing/components/dialog-button"
import { cn } from "@/lib/utils"

const navLinks = [
  { label: "Funktionen", href: "#funktionen" },
  { label: "Open Source", href: "#open-source" },
  { label: "FAQ", href: "#faq" },
]

export function LandingHeader() {
  const [menuOpen, setMenuOpen] = React.useState(false)

  return (
    <header className="relative z-10 mx-[5.2%] flex h-[103px] items-center justify-between border-b max-[760px]:mx-[6%] max-[760px]:h-[79px]">
      <a href="#top" aria-label="advoc8.me Startseite">
        <Logo className="max-[760px]:text-[23px] max-[400px]:text-[21px]" />
      </a>
      <nav
        id="landing-nav"
        aria-label="Hauptnavigation"
        className={cn(
          "ml-[90px] flex gap-[34px] text-[13px] max-[760px]:absolute max-[760px]:top-[78px] max-[760px]:-inset-x-[6.82%] max-[760px]:ml-0 max-[760px]:justify-between max-[760px]:gap-[15px] max-[760px]:border-b max-[760px]:bg-background max-[760px]:px-[6%] max-[760px]:py-6 max-[760px]:shadow-float",
          !menuOpen && "max-[760px]:hidden"
        )}
      >
        {navLinks.map((link) => (
          <a
            key={link.href}
            href={link.href}
            onClick={() => setMenuOpen(false)}
            className="transition-colors hover:text-secondary-foreground"
          >
            {link.label}
          </a>
        ))}
      </nav>
      <div className="flex items-center gap-2 max-[760px]:gap-1">
        <ThemeSwitcher />
        <DialogButton
          dialog="demo"
          className="gap-[17px] px-[17px] py-3 hover:translate-y-0 max-[760px]:gap-2.5 max-[760px]:px-3 max-[760px]:py-2.5 max-[760px]:text-[10px] max-[400px]:[&_svg]:hidden max-[350px]:hidden"
        >
          Demo entdecken
          <ArrowUpRightIcon className="size-[15px]" />
        </DialogButton>
        <Button
          variant="ghost"
          aria-label={menuOpen ? "Menü schließen" : "Menü öffnen"}
          aria-expanded={menuOpen}
          aria-controls="landing-nav"
          onClick={() => setMenuOpen((open) => !open)}
          className="hidden h-auto p-1 text-heading max-[760px]:inline-flex"
        >
          {menuOpen ? <XIcon className="size-[22px]" /> : <MenuIcon className="size-[22px]" />}
        </Button>
      </div>
    </header>
  )
}
