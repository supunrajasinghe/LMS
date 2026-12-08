"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/client";
import { signInAction, type FormState } from "@/lib/auth/actions";
import { Field } from "./field";
import { FormAlert } from "./form-alert";
import { PasswordInput } from "./password-input";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signInAction, {});
  const err = state.fieldErrors ?? {};
  const t = useT();
  const l = t.auth.login;
  return (
    // key re-applies the returned values: React resets a form after its action runs
    <form key={state.values?.identifier ?? ""} action={action} className="space-y-4" noValidate>
      <FormAlert message={state.error} />
      {next && <input type="hidden" name="next" value={next} />}
      <Field id="identifier" label={l.identifier} error={err.identifier}>
        <Input
          id="identifier"
          name="identifier"
          autoComplete="username"
          inputMode="email"
          placeholder={l.identifierPh}
          defaultValue={state.values?.identifier}
          aria-invalid={Boolean(err.identifier)}
          className="h-11 bg-card"
          required
        />
      </Field>
      <Field id="password" label={t.auth.password} error={err.password}>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          aria-invalid={Boolean(err.password)}
          required
        />
      </Field>
      <p className="-mt-2 text-right text-sm">
        <Link href="/forgot-password" className="text-muted-foreground hover:text-foreground hover:underline">{l.forgot}</Link>
      </p>
      <Button type="submit" className="h-11 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} {l.submit}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {l.newStudent}{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">{l.create}</Link>
      </p>
    </form>
  );
}
