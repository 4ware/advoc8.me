"use client"

import { useRouter } from "next/navigation"
import { FormMessage } from "@/components/form/form-message"
import { Button } from "@/components/ui/button"
import { getClientErrorMessage } from "@/features/clients/lib/client-error"
import { useAcceptPortalInvitation } from "@/features/portal/hooks/use-portal"
import type { PortalAcceptValues } from "@/features/portal/types/portal"

/** For invited clients who already have an account and are logged in. */
export function AcceptPortalInvitation(values: PortalAcceptValues) {
  const router = useRouter()
  const accept = useAcceptPortalInvitation()
  return (
    <div className="flex flex-col gap-4">
      {accept.error ? <FormMessage>{getClientErrorMessage(accept.error)}</FormMessage> : null}
      <Button
        className="h-10 w-full"
        disabled={accept.isPending}
        onClick={() => accept.mutate(values, { onSuccess: () => router.replace("/portal") })}
      >
        Portal öffnen
      </Button>
    </div>
  )
}
