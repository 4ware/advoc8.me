import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { previewCases } from "@/features/landing/lib/content"

/** "Zuletzt bearbeitete Akten" table of the illustrative dashboard. */
export function PreviewCases() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium">Zuletzt bearbeitete Akten</h4>
        <span className="text-xs text-muted-foreground">Alle Akten</span>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Akte / Mandant</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Bearbeitet</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {previewCases.map((item) => (
            <TableRow key={item.reference}>
              <TableCell>
                <div className="flex flex-col">
                  <span className="font-medium">{item.title}</span>
                  <span className="text-xs text-muted-foreground">{item.reference}</span>
                </div>
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{item.status}</Badge>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex items-center justify-end gap-2">
                  <span className="text-xs text-muted-foreground">{item.edited}</span>
                  <Avatar size="sm">
                    <AvatarFallback>{item.initials}</AvatarFallback>
                  </Avatar>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
