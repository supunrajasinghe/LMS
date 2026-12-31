import { Search } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { StudentsTable } from "@/components/shell/students-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireRole } from "@/lib/auth/session";
import { countStudents, listStudents } from "@/lib/students/queries";
import { getTr } from "@/lib/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTr())("Students") });

export default async function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  const tr = await getTr();
  await requireRole("ADMIN", "/admin/students");
  const { q } = await searchParams;
  const term = typeof q === "string" ? q : undefined;
  const [total, students] = await Promise.all([countStudents(), listStudents({ q: term, limit: 200 })]);
  return (
    <>
      <PageHeader title={tr("Students")} description={tr("{n} registered", { n: total })} />
      <form className="mb-4 flex gap-2" action="/admin/students">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={term} placeholder={tr("Name, email, mobile or student code")} className="h-11 bg-card pl-9" />
        </div>
        <Button type="submit" className="h-11">{tr("Search")}</Button>
      </form>
      <StudentsTable students={students} empty={term ? tr('No students match "{term}".', { term }) : "No students yet."} />
    </>
  );
}
