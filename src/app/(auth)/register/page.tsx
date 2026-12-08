import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { examYearOptions, homeFor } from "@/lib/auth/fields";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Register" };

export default async function RegisterPage() {
  const session = await getSession();
  if (session) redirect(homeFor(session.user.role));
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Create your student account</h1>
      <p className="mb-7 mt-1 text-muted-foreground">Free to register. You&apos;ll get a student code right away.</p>
      <RegisterForm examYears={examYearOptions()} />
    </>
  );
}
