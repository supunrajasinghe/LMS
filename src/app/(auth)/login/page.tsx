import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { homeFor } from "@/lib/auth/fields";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const session = await getSession();
  if (session) redirect(homeFor(session.user.role));
  const { next } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mb-7 mt-1 text-muted-foreground">Log in with your mobile number or email.</p>
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </>
  );
}
