import { Megaphone } from "lucide-react";
import type { AnnouncementRow } from "@/lib/announcements/service";
import { getLang } from "@/lib/i18n/server";
import { dayMonth } from "@/lib/months";

/** Unexpired announcements on the student dashboard (D-32). */
export async function StudentAnnouncements({ posts, heading }: { posts: AnnouncementRow[]; heading: string }) {
  if (!posts.length) return null;
  const lang = await getLang();
  return (
    <section aria-labelledby="announcements" className="mb-6 rounded-2xl border border-highlight/40 bg-highlight/10 p-4 sm:p-5">
      <h2 id="announcements" className="flex items-center gap-2 font-semibold">
        <Megaphone className="size-4 text-primary" /> {heading}
      </h2>
      <ul className="mt-3 space-y-3">
        {posts.map((p) => (
          <li key={p.id} className="rounded-xl bg-card p-3 shadow-xs">
            <p className="font-medium">{p.title}</p>
            <p className="text-xs text-muted-foreground">{dayMonth(p.createdAt, lang)}{p.batchTitle ? ` · ${p.batchTitle}` : ""}</p>
            <p className="mt-1.5 whitespace-pre-line text-sm">{p.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
