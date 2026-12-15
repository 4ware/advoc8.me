"use client"

import * as React from "react"
import { EllipsisIcon, PencilIcon, UserMinusIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { EditMemberDialog } from "@/features/team/components/edit-member-dialog"
import { RemoveMemberDialog } from "@/features/team/components/remove-member-dialog"
import { positionLabels, type TeamMember } from "@/features/team/types/team"

export function MemberRow({ member }: { member: TeamMember }) {
  const [dialog, setDialog] = React.useState<"edit" | "remove" | null>(null)
  const canEdit = !member.isOwner || member.isSelf
  const canRemove = !member.isOwner && !member.isSelf

  return (
    <li className="flex items-center gap-4 border-t px-5 py-3.5 first:border-t-0">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="truncate">{member.name}</span>
          {member.isOwner ? <Badge variant="secondary">Inhaber</Badge> : null}
          {member.isAdmin ? <Badge variant="secondary">Admin</Badge> : null}
          {member.isSelf ? <Badge variant="outline">Sie</Badge> : null}
        </p>
        <p className="truncate text-sm text-muted-foreground">{member.email}</p>
      </div>
      <span className="text-sm">{positionLabels[member.position]}</span>
      {canEdit ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Aktionen für ${member.name}`}
            render={<Button variant="ghost" size="icon-sm" />}
          >
            <EllipsisIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onSelect={() => setDialog("edit")}>
              <PencilIcon />
              Bearbeiten
            </DropdownMenuItem>
            {canRemove ? (
              <DropdownMenuItem variant="destructive" onSelect={() => setDialog("remove")}>
                <UserMinusIcon />
                Entfernen
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span aria-hidden="true" className="size-8" />
      )}
      <EditMemberDialog
        member={member}
        open={dialog === "edit"}
        onOpenChange={(open) => setDialog(open ? "edit" : null)}
      />
      <RemoveMemberDialog
        member={member}
        open={dialog === "remove"}
        onOpenChange={(open) => setDialog(open ? "remove" : null)}
      />
    </li>
  )
}
