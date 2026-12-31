import { storage } from "@/lib/storage";
import type { SiteSettings } from "@/lib/site";
import { cn } from "@/lib/utils";

export const teacherPhotoUrl = (teacher: SiteSettings["teacher"]) => (teacher.photoKey ? storage().publicUrl(teacher.photoKey) : null);

/** The teacher's photo from Settings, or the first letter of the last name until there is one. */
export function TeacherAvatar({ teacher, className }: { teacher: SiteSettings["teacher"]; className?: string }) {
  const url = teacherPhotoUrl(teacher);
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={teacher.name} className={cn("size-16 shrink-0 rounded-2xl object-cover object-top", className)} />;
  }
  return (
    <span aria-hidden className={cn("grid size-16 shrink-0 place-items-center rounded-2xl bg-primary/10 text-2xl font-bold text-primary", className)}>
      {(teacher.name.trim().split(/\s+/).pop() ?? "T")[0]}
    </span>
  );
}

/** One qualification per line: separate them with " · " in Settings. */
export const qualifications = (title: string) => title.split(/\s+·\s+/).filter(Boolean);
