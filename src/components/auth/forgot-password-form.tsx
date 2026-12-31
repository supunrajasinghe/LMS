"use client";

import { Loader2, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/client";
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
  const t = useT();
  const f = t.auth.forgot;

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
          <p>{f.sentBefore && `${f.sentBefore} `}<span className="font-semibold">{latest.identifier}</span> {f.sentAfter}</p>
        </div>
        <FormAlert message={latest.error} />
        <input type="hidden" name="identifier" value={latest.identifier ?? ""} />
        <Field id="code" label={t.auth.codeLabel} error={err.code}>
          <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" aria-invalid={Boolean(err.code)} className="h-14 bg-background text-center font-mono text-xl tracking-[0.4em]" autoFocus required />
        </Field>
        <Field id="password" label={f.newPassword} error={err.password} hint={t.auth.passwordHint}>
          <PasswordInput id="password" name="password" autoComplete="new-password" aria-invalid={Boolean(err.password)} required />
        </Field>
        <Button type="submit" className="h-12 w-full text-base" disabled={completing}>
          {completing && <Loader2 className="animate-spin" />} {f.set}
        </Button>
        <button type="button" onClick={() => setBack(true)} className="w-full text-center text-sm text-muted-foreground hover:text-foreground hover:underline">
          {f.notReceived}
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
      <Field id="identifier" label={f.identifier} error={latest.fieldErrors?.identifier}>
        <Input id="identifier" name="identifier" autoComplete="username" placeholder="07X XXX XXXX" defaultValue={latest.identifier} aria-invalid={Boolean(latest.fieldErrors?.identifier)} className="h-12 bg-background" required />
      </Field>
      <Button type="submit" className="h-12 w-full text-base" disabled={finding}>
        {finding && <Loader2 className="animate-spin" />} {f.sendCode}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {f.remembered} <Link href="/login" className="font-medium text-primary hover:underline">{f.login}</Link>
      </p>
    </form>
  );
}
