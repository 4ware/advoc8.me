import { ArrowLeftIcon } from "lucide-react"
import Link from "next/link"
import { FormMessage } from "@/components/form/form-message"
import { Logo } from "@/components/logo"
import { ThemeSwitcher } from "@/components/theme-switcher"
import { EmailForm } from "@/features/profile/components/email-form"
import { NameForm } from "@/features/profile/components/name-form"
import { PasswordForm } from "@/features/profile/components/password-form"
import { UserMenu } from "@/features/profile/components/user-menu"

/** Lets users edit their own name, email address and password. */
export function Profile({
  user,
  notice,
}: {
  user: { name: string; email: string }
  notice?: { tone: "error" | "success"; text: string }
}) {
  return (
    <div className="min-h-svh text-heading">
      <header className="flex h-16 items-center justify-between border-b px-8 max-[760px]:px-4">
        <Link href="/dashboard" aria-label="advoc8.me Übersicht">
          <Logo size="sm" />
        </Link>
        <div className="flex items-center gap-3">
          <ThemeSwitcher />
          <UserMenu name={user.name} email={user.email} />
        </div>
      </header>
      <main className="mx-auto max-w-[860px] p-8 max-[760px]:p-5">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 rounded-sm text-sm text-muted-foreground outline-none hover:text-heading focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeftIcon aria-hidden="true" className="size-4" />
          Zur Übersicht
        </Link>
        <h1 className="mt-5 font-heading text-[28px] font-semibold tracking-[-0.8px]">
          Ihr Profil<span className="text-secondary-foreground">.</span>
        </h1>
        <div className="mt-7 flex flex-col gap-5">
          {notice ? <FormMessage tone={notice.tone}>{notice.text}</FormMessage> : null}
          <NameForm name={user.name} />
          <EmailForm email={user.email} />
          <PasswordForm />
        </div>
      </main>
    </div>
  )
}
