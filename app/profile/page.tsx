import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { emailChangeNotice } from "@/features/auth/lib/email-change-notice"
import { getSession } from "@/features/auth/lib/session"
import { Profile } from "@/features/profile/components/profile"

export const metadata: Metadata = { title: "Profil — advoc8.me" }

/** Also the target of the links that confirm an email change (`?email=`). */
export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const { email, error } = await searchParams
  const text = error ? undefined : emailChangeNotice(email)

  const session = await getSession()
  // The links may be opened in a browser where the user isn't logged in.
  if (!session) redirect(text ? `/login?email=${email}` : "/login")

  const { name, email: address } = session.user
  return (
    <Profile
      user={{ name, email: address }}
      notice={
        error
          ? { tone: "error", text: "Dieser Link ist ungültig oder abgelaufen." }
          : text
            ? { tone: "success", text }
            : undefined
      }
    />
  )
}
