import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { homeFor } from "@/lib/auth/fields";
import { getSession } from "@/lib/auth/session";
import { getSiteT, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.forgot };
}

export default async function ForgotPasswordPage() {
  const session = await getSession();
  if (session) redirect(homeFor(session.user.role));
  const f = (await getT()).auth.forgot;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{f.title}</h1>
      <p className="mb-7 mt-1 text-muted-foreground">{f.subtitle}</p>
      <ForgotPasswordForm />
    </>
  );
}
