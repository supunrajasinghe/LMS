import { Megaphone } from "lucide-react";
import type { Announcement } from "@/lib/api/types";
import { getLang } from "@/lib/i18n/server";
import { dayMonth } from "@/lib/months";

/** Unexpired announcements on the student dashboard (D-32). */
export async function StudentAnnouncements({ posts }: { posts: Announcement[] }) {
  const lang = await getLang();
  return (
    <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
      {posts.map((p) => (
        <li key={p.id} className="flex gap-3 px-4 py-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-highlight/20 text-highlight-foreground"><Megaphone className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{p.title}</p>
            <p className="mt-0.5 whitespace-pre-line break-words text-sm">{p.body}</p>
            <p className="mt-1 text-xs text-muted-foreground">{p.batchTitle ? `${p.batchTitle} · ` : ""}{dayMonth(new Date(p.createdAt), lang)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
