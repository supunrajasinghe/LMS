import { Search } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { StudentsTable } from "@/components/shell/students-table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireRole } from "@/lib/auth/session";
import { countStudents, listStudents } from "@/lib/students/queries";

export const metadata: Metadata = { title: "Students" };

export default async function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  await requireRole("ADMIN", "/admin/students");
  const { q } = await searchParams;
  const term = typeof q === "string" ? q : undefined;
  const [total, students] = await Promise.all([countStudents(), listStudents({ q: term, limit: 200 })]);
  return (
    <>
      <PageHeader title="Students" description={`${total} registered`} />
      <form className="mb-4 flex gap-2" action="/admin/students">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={term} placeholder="Name, email, mobile or student code" className="h-10 bg-card pl-9" />
        </div>
        <Button type="submit">Search</Button>
      </form>
      <StudentsTable students={students} empty={term ? `No students match "${term}".` : "No students yet."} />
    </>
  );
}
