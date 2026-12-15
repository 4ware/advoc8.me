"use client"

import { useQueryClient } from "@tanstack/react-query"
import { LogOutIcon, UserIcon } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useLogout } from "@/features/auth/hooks/use-auth-mutations"
import { getInitials } from "@/features/profile/lib/initials"

/** The user's initials at the top right; opens profile and logout. */
export function UserMenu({ name, email }: { name: string; email: string }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const logout = useLogout()

  const handleLogout = () =>
    logout.mutate(undefined, {
      onSuccess: () => {
        // Nothing of this user may stay behind for the next one.
        queryClient.clear()
        router.replace("/login")
        router.refresh()
      },
    })

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Benutzermenü"
        className="grid size-9 cursor-pointer place-items-center rounded-full bg-wash text-xs font-semibold text-heading outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {getInitials(name)}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <div className="px-2 py-1.5 text-sm">
          <p className="truncate font-medium">{name}</p>
          <p className="truncate text-xs text-muted-foreground">{email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/profile" />}>
          <UserIcon />
          Profil
        </DropdownMenuItem>
        <DropdownMenuItem
          // Stays open, so a failed logout can be shown.
          closeOnSelect={false}
          disabled={logout.isPending}
          onSelect={handleLogout}
        >
          <LogOutIcon />
          Abmelden
        </DropdownMenuItem>
        {logout.error ? (
          <p role="alert" className="px-2 py-1.5 text-xs text-destructive">
            Abmelden fehlgeschlagen.
          </p>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
