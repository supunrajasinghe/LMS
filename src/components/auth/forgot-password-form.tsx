"use client";

import { Loader2, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { completeResetAction, startResetAction, type ResetState } from "@/lib/auth/reset-actions";
import { Field } from "./field";
import { FormAlert } from "./form-alert";
import { PasswordInput } from "./password-input";

export function ForgotPasswordForm() {
  const [found, findAction, finding] = useActionState<ResetState, FormData>(startResetAction, {});
  const [done, completeAction, completing] = useActionState<ResetState, FormData>(completeResetAction, {});
  const [last, setLast] = useState<"find" | "done">("find");
  const [back, setBack] = useState(false);
  const latest = last === "done" ? done : found;

  if (latest.step === "code" && !back) {
    const err = latest.fieldErrors ?? {};
    return (
      <form
        action={(fd) => {
          setLast("done");
          completeAction(fd);
        }}
        className="space-y-4"
        noValidate
      >
        <div className="flex gap-3 rounded-xl bg-secondary/70 p-4 text-sm">
          <MessageSquareText className="mt-0.5 size-5 shrink-0 text-primary" />
          <p>If <span className="font-semibold">{latest.identifier}</span> belongs to an account, we&rsquo;ve texted a 6-digit code to its mobile number. It can take a minute to arrive.</p>
        </div>
        <FormAlert message={latest.error} />
        <input type="hidden" name="identifier" value={latest.identifier ?? ""} />
        <Field id="code" label="Code from the SMS" error={err.code}>
          <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" aria-invalid={Boolean(err.code)} className="h-12 bg-card text-center font-mono text-xl tracking-[0.4em]" autoFocus required />
        </Field>
        <Field id="password" label="New password" error={err.password} hint="At least 8 characters.">
          <PasswordInput id="password" name="password" autoComplete="new-password" aria-invalid={Boolean(err.password)} required />
        </Field>
        <Button type="submit" className="h-11 w-full" disabled={completing}>
          {completing && <Loader2 className="animate-spin" />} Set new password
        </Button>
        <button type="button" onClick={() => setBack(true)} className="w-full text-center text-sm text-muted-foreground hover:text-foreground hover:underline">
          Didn&rsquo;t get it? Send a new code
        </button>
      </form>
    );
  }

  return (
    <form
      action={(fd) => {
        setLast("find");
        setBack(false);
        findAction(fd);
      }}
      className="space-y-4"
      noValidate
    >
      <FormAlert message={latest.error} />
      <Field id="identifier" label="Mobile number or email" error={latest.fieldErrors?.identifier}>
        <Input id="identifier" name="identifier" autoComplete="username" placeholder="07X XXX XXXX" defaultValue={latest.identifier} aria-invalid={Boolean(latest.fieldErrors?.identifier)} className="h-11 bg-card" required />
      </Field>
      <Button type="submit" className="h-11 w-full" disabled={finding}>
        {finding && <Loader2 className="animate-spin" />} Send code
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Remembered it? <Link href="/login" className="font-medium text-primary hover:underline">Log in</Link>
      </p>
    </form>
  );
}
