import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { homeFor } from "@/lib/auth/fields";
import { getSession } from "@/lib/auth/session";
import { getSiteT, getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getSiteT()).titles.login };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const session = await getSession();
  if (session) redirect(homeFor(session.user.role));
  const { next, reset } = await searchParams;
  const l = (await getT()).auth.login;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{l.title}</h1>
      <p className="mb-7 mt-1 text-muted-foreground">{l.subtitle}</p>
      {reset === "1" && (
        <p className="mb-5 rounded-xl border bg-success/10 px-4 py-3 text-sm">{l.resetDone}</p>
      )}
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </>
  );
}
