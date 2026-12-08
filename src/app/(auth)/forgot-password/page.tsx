import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { homeFor } from "@/lib/auth/fields";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage() {
  const session = await getSession();
  if (session) redirect(homeFor(session.user.role));
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Forgot your password?</h1>
      <p className="mb-7 mt-1 text-muted-foreground">We&rsquo;ll text a code to the mobile number on your account.</p>
      <ForgotPasswordForm />
    </>
  );
}
