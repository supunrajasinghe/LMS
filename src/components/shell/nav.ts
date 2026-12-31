import type { AdminText } from "@/lib/i18n/admin";
import {
  BookOpen,
  ClipboardCheck,
  FileStack,
  GraduationCap,
  LayoutDashboard,
  Layers,
  Megaphone,
  PenLine,
  Settings,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/** `waiting` names the count beside a teacher link, `tab` puts it in the phone's bottom bar. `key` names the label in the student dictionary (D-35); admin labels go through `tr` (D-53). */
export type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean; key?: "home" | "classes" | "exams" | "payments"; waiting?: "slips" | "toMark"; tab?: boolean };

export const STUDENT_NAV: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard, exact: true, key: "home" },
  { href: "/dashboard/classes", label: "Classes", icon: BookOpen, key: "classes" },
  { href: "/dashboard/exams", label: "Exams", icon: PenLine, key: "exams" },
  { href: "/dashboard/payments", label: "Payments", icon: Wallet, key: "payments" },
];

export const ADMIN_NAV: (NavItem & { label: AdminText })[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/payments", label: "Payments", icon: Wallet, waiting: "slips", tab: true },
  { href: "/admin/submissions", label: "Marking", icon: ClipboardCheck, waiting: "toMark", tab: true },
  { href: "/admin/exams", label: "Exams", icon: PenLine, tab: true },
  { href: "/admin/materials", label: "Materials", icon: FileStack },
  { href: "/admin/batches", label: "Batches", icon: Layers },
  { href: "/admin/students", label: "Students", icon: GraduationCap },
  { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function isActive(item: NavItem, pathname: string): boolean {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
