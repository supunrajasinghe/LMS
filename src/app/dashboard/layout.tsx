import type { Metadata } from "next";
import { AppShell } from "@/components/shell/app-shell";
import { getSite } from "@/lib/settings/site";
import { requireRole } from "@/lib/auth/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function StudentLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireRole("STUDENT", "/dashboard");
  return (
    <AppShell siteName={(await getSite()).name} area="student" user={{ name: user.name, subtitle: user.studentCode ?? "Student" }}>
      {children}
    </AppShell>
  );
}
