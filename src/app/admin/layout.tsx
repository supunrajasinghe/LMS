import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/auth/session";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireRole("ADMIN", "/admin");
  return (
    <AppShell area="admin" user={{ name: user.name, subtitle: "Teacher" }}>
      {children}
    </AppShell>
  );
}
