"use client"

import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import { useAcceptInvitation } from "@/features/auth/hooks/use-auth-mutations"
import { getErrorMessage } from "@/features/auth/lib/auth-error"

/** For invited people who already have an account and are logged in. */
export function AcceptInvitation({ invitationId }: { invitationId: string }) {
  const router = useRouter()
  const accept = useAcceptInvitation()

  return (
    <div className="flex flex-col gap-4">
      {accept.error ? <FormMessage>{getErrorMessage(accept.error)}</FormMessage> : null}
      <Button
        className="h-10 w-full"
        disabled={accept.isPending}
        onClick={() =>
          accept.mutate(invitationId, { onSuccess: () => router.replace("/dashboard") })
        }
      >
        Einladung annehmen
      </Button>
    </div>
  )
}
