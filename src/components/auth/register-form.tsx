"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { signUpAction, type FormState } from "@/lib/auth/actions";
import { DISTRICTS } from "@/lib/auth/fields";
import { Field } from "./field";
import { FormAlert } from "./form-alert";
import { PasswordInput } from "./password-input";

export function RegisterForm({ examYears }: { examYears: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signUpAction, {});
  const err = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    // key resets uncontrolled fields to the returned values after each submit
    <form key={JSON.stringify(v)} action={action} className="space-y-4" noValidate>
      <FormAlert message={state.error} />
      <Field id="name" label="Full name" error={err.name}>
        <Input id="name" name="name" autoComplete="name" defaultValue={v.name} aria-invalid={Boolean(err.name)} className="h-11 bg-card" required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="mobile" label="Mobile number" error={err.mobile} hint="You can log in with this number.">
          <Input id="mobile" name="mobile" type="tel" inputMode="tel" autoComplete="tel" placeholder="07X XXX XXXX" defaultValue={v.mobile} aria-invalid={Boolean(err.mobile)} className="h-11 bg-card" required />
        </Field>
        <Field id="email" label="Email (optional)" error={err.email}>
          <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" defaultValue={v.email} aria-invalid={Boolean(err.email)} className="h-11 bg-card" />
        </Field>
      </div>
      <Field id="password" label="Password" error={err.password} hint="At least 8 characters.">
        <PasswordInput id="password" name="password" autoComplete="new-password" aria-invalid={Boolean(err.password)} required />
      </Field>
      <Field id="school" label="School" error={err.school}>
        <Input id="school" name="school" autoComplete="organization" placeholder="e.g. Royal College, Colombo 07" defaultValue={v.school} aria-invalid={Boolean(err.school)} className="h-11 bg-card" required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="district" label="District" error={err.district}>
          <NativeSelect id="district" name="district" defaultValue={v.district ?? ""} aria-invalid={Boolean(err.district)} required>
            <option value="" disabled>Choose district</option>
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="examYear" label="A/L exam year" error={err.examYear}>
          <NativeSelect id="examYear" name="examYear" defaultValue={v.examYear ?? ""} aria-invalid={Boolean(err.examYear)} required>
            <option value="" disabled>Choose year</option>
            {examYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Button type="submit" className="h-11 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Create account
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">Log in</Link>
      </p>
    </form>
  );
}
