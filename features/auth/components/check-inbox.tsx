"use client"

import { Button } from "@/components/ui/button"
import { AuthCard } from "@/features/auth/components/auth-card"
import { FormMessage } from "@/features/auth/components/form-message"
import { TextLink } from "@/features/auth/components/text-link"
import { useResendVerification } from "@/features/auth/hooks/use-auth-mutations"
import { getErrorMessage } from "@/features/auth/lib/auth-error"

/** Shown after signup until the link in the verification email is opened. */
export function CheckInbox({ email }: { email: string }) {
  const resend = useResendVerification()

  return (
    <AuthCard
      title="Bitte bestätigen Sie Ihre E-Mail-Adresse."
      description={
        <>
          Wir haben eine E-Mail an <strong className="text-heading">{email}</strong>{" "}
          geschickt. Öffnen Sie den Link darin, um Ihr Konto zu aktivieren.
        </>
      }
      footer={<TextLink href="/login">Zur Anmeldung</TextLink>}
    >
      <div className="flex flex-col gap-4">
        {resend.isSuccess ? (
          <FormMessage tone="success">Wir haben Ihnen einen neuen Link geschickt.</FormMessage>
        ) : null}
        {resend.error ? <FormMessage>{getErrorMessage(resend.error)}</FormMessage> : null}
        <Button
          variant="outline"
          className="h-10 w-full"
          disabled={resend.isPending}
          onClick={() => resend.mutate({ email })}
        >
          E-Mail erneut senden
        </Button>
      </div>
    </AuthCard>
  )
}
