import Link from "next/link"
import { Logo } from "@/components/logo"
import { ThemeSwitcher } from "@/components/theme-switcher"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-[5.2%] flex h-20 items-center justify-between">
        <Link href="/" aria-label="advoc8.me Startseite">
          <Logo size="sm" />
        </Link>
        <ThemeSwitcher />
      </header>
      <main className="flex flex-1 items-center justify-center px-5 pt-4 pb-20">
        {children}
      </main>
    </div>
  )
}
