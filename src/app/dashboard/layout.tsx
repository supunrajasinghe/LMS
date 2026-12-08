import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/session";

export default async function StudentLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireRole("STUDENT", "/dashboard");
  return (
    <AppShell area="student" user={{ name: user.name, subtitle: user.studentCode ?? "Student" }}>
      {children}
    </AppShell>
  );
}
