import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { examYearOptions, homeFor } from "@/lib/auth/fields";
import { getSession } from "@/lib/auth/session";
import { getSiteT, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.register };
}

export default async function RegisterPage() {
  const session = await getSession();
  if (session) redirect(homeFor(session.user.role));
  const r = (await getT()).auth.register;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{r.title}</h1>
      <p className="mb-7 mt-1 text-muted-foreground">{r.subtitle}</p>
      <RegisterForm examYears={examYearOptions()} />
    </>
  );
}
