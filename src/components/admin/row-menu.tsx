"use client";

import { ExternalLink, MoreVertical, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useTr } from "@/lib/i18n/admin-client";

/** Open, edit and delete for one row, behind one button: delete is never one slip of the thumb away. */
export function RowMenu({ title, editHref, openHref, onDelete, disabled }: { title: string; editHref: string; openHref?: string | null; onDelete: () => void; disabled?: boolean }) {
  const tr = useTr();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-10" disabled={disabled} aria-label={tr("More for {title}", { title })}><MoreVertical /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40 [&_[role=menuitem]]:min-h-10">
        {openHref && <DropdownMenuItem asChild><a href={openHref} target="_blank" rel="noreferrer"><ExternalLink /> {tr("Open")}</a></DropdownMenuItem>}
        <DropdownMenuItem asChild><Link href={editHref}><Pencil /> {tr("Edit")}</Link></DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={onDelete}><Trash2 /> {tr("Delete")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
