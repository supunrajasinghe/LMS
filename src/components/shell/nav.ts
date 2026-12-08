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

export type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean };

export const STUDENT_NAV: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/classes", label: "Classes", icon: BookOpen },
  { href: "/dashboard/exams", label: "Exams", icon: PenLine },
  { href: "/dashboard/payments", label: "Payments", icon: Wallet },
];

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/batches", label: "Batches", icon: Layers },
  { href: "/admin/materials", label: "Materials", icon: FileStack },
  { href: "/admin/exams", label: "Exams", icon: PenLine },
  { href: "/admin/submissions", label: "Marking", icon: ClipboardCheck },
  { href: "/admin/payments", label: "Payments", icon: Wallet },
  { href: "/admin/students", label: "Students", icon: GraduationCap },
  { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function isActive(item: NavItem, pathname: string): boolean {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
