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
          className="h-12 bg-background placeholder:text-sm"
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
        <Link href="/forgot-password" className="inline-block py-1 font-medium text-primary hover:underline">{l.forgot}</Link>
      </p>
      <Button type="submit" className="h-12 w-full text-base" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} {l.submit}
      </Button>
      <div className="border-t pt-5">
        <p className="mb-2.5 text-center text-sm text-muted-foreground">{l.newStudent}</p>
        <Button variant="outline" asChild className="h-12 w-full text-base"><Link href="/register">{l.create}</Link></Button>
      </div>
    </form>
  );
}
