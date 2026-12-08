"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signInAction, type FormState } from "@/lib/auth/actions";
import { Field } from "./field";
import { FormAlert } from "./form-alert";
import { PasswordInput } from "./password-input";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signInAction, {});
  const err = state.fieldErrors ?? {};
  return (
    // key re-applies the returned values: React resets a form after its action runs
    <form key={state.values?.identifier ?? ""} action={action} className="space-y-4" noValidate>
      <FormAlert message={state.error} />
      {next && <input type="hidden" name="next" value={next} />}
      <Field id="identifier" label="Email or mobile number" error={err.identifier}>
        <Input
          id="identifier"
          name="identifier"
          autoComplete="username"
          inputMode="email"
          placeholder="07X XXX XXXX or you@example.com"
          defaultValue={state.values?.identifier}
          aria-invalid={Boolean(err.identifier)}
          className="h-11 bg-card"
          required
        />
      </Field>
      <Field id="password" label="Password" error={err.password}>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          aria-invalid={Boolean(err.password)}
          required
        />
      </Field>
      <p className="-mt-2 text-right text-sm">
        <Link href="/forgot-password" className="text-muted-foreground hover:text-foreground hover:underline">Forgot password?</Link>
      </p>
      <Button type="submit" className="h-11 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Log in
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        New student?{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">Create an account</Link>
      </p>
    </form>
  );
}
